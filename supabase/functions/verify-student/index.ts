import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

function getDefaultApiKey(variableName: string) {
  const rawKeys = Deno.env.get(variableName)
  if (!rawKeys) return undefined

  try {
    const keys: unknown = JSON.parse(rawKeys)
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) {
      console.error(`${variableName} must contain a JSON object.`)
      return undefined
    }

    const defaultKey = (keys as Record<string, unknown>).default
    if (typeof defaultKey !== 'string' || !defaultKey) {
      console.error(`${variableName} does not contain a default key.`)
      return undefined
    }
    return defaultKey
  } catch (error) {
    console.error(`Unable to parse ${variableName}.`, error)
    return undefined
  }
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceRoleKey =
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || getDefaultApiKey('SUPABASE_SECRET_KEYS')
const anonKey =
  Deno.env.get('SUPABASE_ANON_KEY') || getDefaultApiKey('SUPABASE_PUBLISHABLE_KEYS')
const portalAuthSecret = Deno.env.get('PORTAL_AUTH_SECRET')
const encoder = new TextEncoder()
const allowedOrigins = new Set(
  (Deno.env.get('PORTAL_ALLOWED_ORIGINS') ||
    'https://gambitacademy-karthik.github.io,https://app.gambitchessacademy.com,https://www.gambitchessacademy.com,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)

const headersFor = (origin: string | null) => ({
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': origin || '',
  'Vary': 'Origin',
})

const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headersFor(origin), 'Content-Type': 'application/json' },
  })

async function hmacHex(value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(portalAuthSecret!),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value))
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function parseDob(value: unknown) {
  if (typeof value !== 'string' || !/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null
  const [day, month, year] = value.split('/').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
}

async function findAuthUserId(admin: SupabaseClient, email: string) {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const user = data.users.find((candidate) => candidate.email === email)
    if (user) return user.id
    if (data.users.length < 1000) break
  }
  return null
}

async function getOrCreateAuthAccount(
  admin: SupabaseClient,
  student: { id: string; f_name: string; l_name: string },
) {
  const studentId = String(student.id)
  const emailHash = await hmacHex(`email:${studentId}`)
  const password = await hmacHex(`password:${studentId}`)
  const email = `student-${emailHash.slice(0, 48)}@portal.invalid`

  const { data: existing, error: mappingError } = await admin
    .from('portal_student_accounts')
    .select('auth_user_id')
    .eq('student_id', studentId)
    .maybeSingle()
  if (mappingError) throw mappingError
  if (existing?.auth_user_id) return { email, password }

  let authUserId = await findAuthUserId(admin, email)
  if (!authUserId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { student_id: studentId },
    })
    if (error) {
      authUserId = await findAuthUserId(admin, email)
      if (!authUserId) throw error
    } else {
      authUserId = data.user.id
    }
  }

  const { error: insertError } = await admin
    .from('portal_student_accounts')
    .upsert({ student_id: studentId, auth_user_id: authUserId }, { onConflict: 'student_id' })
  if (insertError) throw insertError

  return { email, password }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  if (!origin || !allowedOrigins.has(origin)) {
    return json({ error: 'Origin is not allowed.' }, 403, null)
  }
  if (request.method === 'OPTIONS') return new Response('ok', { headers: headersFor(origin) })
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, origin)
  if (!supabaseUrl || !serviceRoleKey || !anonKey || !portalAuthSecret || portalAuthSecret.length < 32) {
    const missingConfiguration = [
      supabaseUrl ? null : 'SUPABASE_URL',
      serviceRoleKey ? null : 'SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEYS.default',
      anonKey ? null : 'SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEYS.default',
      portalAuthSecret && portalAuthSecret.length >= 32 ? null : 'PORTAL_AUTH_SECRET (minimum 32 characters)',
    ].filter((name): name is string => name !== null)
    console.error(
      `Student sign-in is missing required configuration: ${missingConfiguration.join(', ')}`,
    )
    return json({ error: 'Student sign-in is not configured.' }, 500, origin)
  }

  let body: { phone?: unknown; dob?: unknown; studentId?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid request.' }, 400, origin)
  }

  const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '').slice(-10) : ''
  const dob = parseDob(body.dob)
  const selectedStudentId = typeof body.studentId === 'string' ? body.studentId.trim() : ''
  if (phone.length !== 10 || !dob) {
    return json({ error: 'Enter a valid registered mobile and date of birth.' }, 400, origin)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  const phoneHash = await hmacHex(`phone:${phone}`)
  const ipHash = await hmacHex(`ip:${clientIp}`)
  const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString()

  const [{ count: phoneAttempts, error: phoneLimitError }, { count: ipAttempts, error: ipLimitError }] =
    await Promise.all([
      admin
        .from('portal_login_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('phone_hash', phoneHash)
        .gte('created_at', windowStart),
      admin
        .from('portal_login_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash)
        .gte('created_at', windowStart),
    ])
  if (phoneLimitError || ipLimitError) {
    console.error('Unable to check student sign-in rate limits.', phoneLimitError || ipLimitError)
    return json({ error: 'Student sign-in is temporarily unavailable.' }, 503, origin)
  }
  if ((phoneAttempts || 0) >= 5 || (ipAttempts || 0) >= 30) {
    return json({ error: 'Too many sign-in attempts. Please wait and try again.' }, 429, origin)
  }

  const { error: attemptError } = await admin
    .from('portal_login_attempts')
    .insert({ phone_hash: phoneHash, ip_hash: ipHash })
  if (attemptError) {
    console.error('Unable to record a student sign-in attempt.', attemptError)
    return json({ error: 'Student sign-in is temporarily unavailable.' }, 503, origin)
  }

  try {
    const { data: rows, error: studentQueryError } = await admin
      .from('students')
      .select('id, f_name, l_name, dob, status, parent_phone, emergency_phone')
      .or(`parent_phone.ilike.%${phone}%,emergency_phone.ilike.%${phone}%`)
    if (studentQueryError) throw studentQueryError

    const matches = (rows || []).filter((student) => {
      const active = !student.status || String(student.status).toLowerCase() === 'active'
      const parentPhone = String(student.parent_phone || '').replace(/\D/g, '').slice(-10)
      const emergencyPhone = String(student.emergency_phone || '').replace(/\D/g, '').slice(-10)
      return active && (parentPhone === phone || emergencyPhone === phone) && student.dob === dob
    })
    const selected = selectedStudentId
      ? matches.filter((student) => String(student.id) === selectedStudentId)
      : matches

    if (selected.length === 0) {
      return json({ error: 'Verification failed. Check the mobile and date of birth.' }, 401, origin)
    }
    if (selected.length > 1) {
      return json({
        requiresStudentSelection: true,
        students: selected.map(({ id, f_name, l_name }) => ({ id: String(id), f_name, l_name })),
      }, 200, origin)
    }

    const student = selected[0]
    const credentials = await getOrCreateAuthAccount(admin, {
      id: String(student.id),
      f_name: student.f_name,
      l_name: student.l_name,
    })
    const signInClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: signInData, error: signInError } = await signInClient.auth.signInWithPassword(credentials)
    if (signInError || !signInData.session) throw signInError || new Error('Supabase did not return a session.')

    await admin
      .from('portal_login_attempts')
      .delete()
      .eq('phone_hash', phoneHash)

    return json({
      session: signInData.session,
      student: {
        id: String(student.id),
        f_name: student.f_name,
        l_name: student.l_name,
      },
    }, 200, origin)
  } catch (error) {
    console.error('Student sign-in failed on the server.', error)
    return json({ error: 'Student sign-in is temporarily unavailable.' }, 500, origin)
  }
})
