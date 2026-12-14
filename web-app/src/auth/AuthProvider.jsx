import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from './AuthContext.js'
import { supabase } from '../lib/supabase.js'

function clearLegacyStudent() {
  try {
    localStorage.removeItem('gambit_current_student')
  } catch (error) {
    console.error('Unable to clear the legacy student profile', error)
  }
}

async function getVerifiedStudent() {
  const { data: studentId, error: idError } = await supabase.rpc('portal_current_student_id')
  if (idError) throw idError
  if (!studentId) throw new Error('The authenticated account is not linked to a student.')

  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('id, f_name, l_name')
    .eq('id', studentId)
    .single()

  if (studentError) throw studentError
  return {
    id: String(student.id),
    f_name: student.f_name,
    l_name: student.l_name,
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({
    error: null,
    loading: true,
    session: null,
    student: null,
  })
  const hydrationId = useRef(0)
  const verifiedAuthUserId = useRef(null)

  const hydrateSession = useCallback(async (session) => {
    const requestId = ++hydrationId.current
    if (!session) {
      verifiedAuthUserId.current = null
      clearLegacyStudent()
      setAuth({ error: null, loading: false, session: null, student: null })
      return
    }

    if (verifiedAuthUserId.current === session.user.id) {
      setAuth((current) => ({ ...current, loading: false, session }))
      return
    }

    setAuth((current) => ({
      ...current,
      loading: !(current.session?.user.id === session.user.id && current.student),
      session,
    }))
    try {
      const student = await getVerifiedStudent()
      if (requestId !== hydrationId.current) return
      verifiedAuthUserId.current = session.user.id
      localStorage.setItem('gambit_current_student', JSON.stringify(student))
      setAuth({ error: null, loading: false, session, student })
    } catch (error) {
      console.error('Unable to verify the authenticated student session', error)
      if (requestId !== hydrationId.current) return
      verifiedAuthUserId.current = null
      clearLegacyStudent()
      setAuth({
        error: 'Your session could not be verified. Please sign in again.',
        loading: false,
        session: null,
        student: null,
      })
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) console.error('Unable to clear the invalid Supabase session', signOutError)
    }
  }, [])

  useEffect(() => {
    let active = true
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        hydrationId.current += 1
        verifiedAuthUserId.current = null
        clearLegacyStudent()
        setAuth((current) => ({ ...current, loading: false, session: null, student: null }))
        return
      }

      window.setTimeout(() => {
        if (active) void hydrateSession(session)
      }, 0)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        console.error('Unable to restore the Supabase session', error)
        setAuth({
          error: 'Unable to restore your session. Please sign in again.',
          loading: false,
          session: null,
          student: null,
        })
        return
      }
      void hydrateSession(data.session)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [hydrateSession])

  const login = useCallback(async (phone, dob, studentId) => {
    const { data, error } = await supabase.functions.invoke('verify-student', {
      body: { dob, phone, studentId: studentId || undefined },
    })
    if (error?.name === 'FunctionsFetchError') {
      throw new Error(
        'Student sign-in service is unreachable. The verify-student Edge Function may not be deployed yet.',
      )
    }
    if (error?.name === 'FunctionsHttpError' && error.context instanceof Response) {
      let responseError
      try {
        responseError = await error.context.clone().json()
      } catch (parseError) {
        console.error('Unable to read the student sign-in error response', parseError)
      }

      if (typeof responseError?.error === 'string') throw new Error(responseError.error)
      throw new Error(`Student sign-in failed with status ${error.context.status}.`)
    }
    if (error) throw new Error(error.message || 'Unable to verify student credentials.')
    if (data?.requiresStudentSelection) return { students: data.students }
    if (!data?.session?.access_token || !data?.session?.refresh_token) {
      throw new Error('The verification service returned an invalid session.')
    }
    if (!data.student?.id) {
      throw new Error('The verification service did not return a student profile.')
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.setSession(data.session)
    if (sessionError) throw sessionError
    if (data.student) {
      const student = {
        id: String(data.student.id),
        f_name: data.student.f_name,
        l_name: data.student.l_name,
      }
      localStorage.setItem('gambit_current_student', JSON.stringify(student))
      setAuth({ error: null, loading: false, session: sessionData.session, student })
    }
    return { students: null }
  }, [])

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    verifiedAuthUserId.current = null
    clearLegacyStudent()
    setAuth({ error: null, loading: false, session: null, student: null })
  }, [])

  return (
    <AuthContext.Provider value={{ ...auth, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
