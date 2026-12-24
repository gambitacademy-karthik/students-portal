import { StrictMode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import blindfoldPage from '../../legacy-reference/Blind fold game V1.1.html?raw'
import hubPage from '../../legacy-reference/Main Hub V2.7.html?raw'
import computerPage from '../../legacy-reference/Students Portal Computer V1.8.html?raw'
import onlinePage from '../../legacy-reference/Students Portal Online V1.4.html?raw'
import practicePage from '../../legacy-reference/Students Portal PracticeV1.3.html?raw'
import puzzlesPage from '../../legacy-reference/Students Portal Puzzles V3.3.html?raw'
import studiesPage from '../../legacy-reference/Students Portal Studies V2.8.html?raw'
import streakPage from '../../legacy-reference/Students Portal Streak V1.3.html?raw'
import trainingsPage from '../../legacy-reference/Students Training Portal V1.3.html?raw'
import boardKitCss from '../../Shared Libraries/chess-board/academy-board.css?raw'
import boardKitJs from '../../Shared Libraries/chess-board/academy-board.js?raw'
import engineUrl from '../../Shared Libraries/engine/stockfish.js?url'
import { supabase } from './lib/supabase.js'
import './index.css'
import './App.css'

const AuthContext = createContext(null)

function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

const pages = [
  { id: 'hub', title: 'Student Portal', html: hubPage },
  { id: 'puzzles', title: 'Tactical Puzzles', html: puzzlesPage },
  { id: 'studies', title: 'Curriculum Studies', html: studiesPage },
  { id: 'practice', title: 'Practice Sessions', html: practicePage },
  { id: 'trainings', title: 'Trainings', html: trainingsPage },
  { id: 'computer', title: 'Play vs Computer', html: computerPage },
  { id: 'online', title: 'Play Online', html: onlinePage },
  { id: 'blindfold', title: 'Blindfold Chess Memory', html: blindfoldPage },
  { id: 'streak', title: 'Puzzle Streak', html: streakPage },
]

const integrationScript = `
<script>
window.addEventListener('load', function () {
  (function installSharedBoardFeatures() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    var audioContext = null;
    var lastPositions = new WeakMap();
    var scanTimer = null;
    var soundEnabled = true;
    var soundButton = null;

    try {
      soundEnabled = window.localStorage.getItem('gambit_board_sound_enabled') !== 'false';
    } catch (error) {
      console.warn('Unable to restore the chess sound setting', error);
    }

    function updateSoundButton() {
      if (!soundButton) return;
      soundButton.textContent = soundEnabled ? '🔊 Sound On' : '🔇 Sound Off';
      soundButton.setAttribute('aria-pressed', String(soundEnabled));
      soundButton.title = soundEnabled ? 'Turn chess move sounds off' : 'Turn chess move sounds on';
    }

    function addSoundButton() {
      if (soundButton || !document.querySelector('.board-b72b1')) return;
      soundButton = document.createElement('button');
      soundButton.id = 'portal-board-sound-toggle';
      soundButton.type = 'button';
      soundButton.addEventListener('click', function () {
        soundEnabled = !soundEnabled;
        try {
          window.localStorage.setItem('gambit_board_sound_enabled', String(soundEnabled));
        } catch (error) {
          console.error('Unable to save the chess sound setting', error);
        }
        updateSoundButton();
      });
      document.body.appendChild(soundButton);
      updateSoundButton();
    }

    function unlockAudio() {
      if (!AudioContextClass || !soundEnabled) return;
      try {
        audioContext = audioContext || new AudioContextClass();
        if (audioContext.state === 'suspended') {
          audioContext.resume().catch(function (error) {
            console.warn('Chess move audio could not be enabled', error);
          });
        }
      } catch (error) {
        console.warn('Chess move audio is unavailable', error);
      }
    }

    function playMoveSound() {
      if (!soundEnabled || !audioContext || audioContext.state !== 'running') return;
      var oscillator = audioContext.createOscillator();
      var gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(620, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(390, audioContext.currentTime + 0.075);
      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.09);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.095);
    }

    document.addEventListener('pointerdown', function (event) {
      if (event.target.closest('.board-b72b1')) unlockAudio();
    }, { passive: true });

    var boardStyles = document.createElement('style');
    boardStyles.textContent = [
      '#portal-board-sound-toggle{position:fixed;right:16px;bottom:16px;z-index:39;padding:9px 13px;border:1px solid #475569;border-radius:12px;background:#0f172a;color:#f8fafc;box-shadow:0 8px 24px rgba(0,0,0,.4);font:700 12px system-ui,sans-serif;cursor:pointer}',
      '#portal-board-sound-toggle:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}'
    ].join('');
    document.head.appendChild(boardStyles);

    function scanBoards() {
      addSoundButton();
      document.querySelectorAll('.board-b72b1').forEach(function (board) {
        var squares = Array.prototype.slice.call(board.querySelectorAll('.square-55d63'));
        if (squares.length !== 64) return;
        var position = squares
          .map(function (square) {
            var piece = square.querySelector('.piece-417db');
            return (square.getAttribute('data-square') || '') + ':' + (piece ? piece.getAttribute('data-piece') || '' : '');
          })
          .sort()
          .join('|');
        var previous = lastPositions.get(board);
        lastPositions.set(board, position);
        if (previous && previous !== position) playMoveSound();
      });
    }

    var boardObserver = new MutationObserver(function () {
      clearTimeout(scanTimer);
      scanTimer = setTimeout(scanBoards, 100);
    });
    boardObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'data-piece', 'data-square'] });
    scanBoards();
  })();

  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'GET_STUDENT' }, window.origin);
  }

  function navigate(page) {
    window.parent.postMessage({ type: 'REACT_PORTAL_NAVIGATE', page: page }, window.origin);
  }
  document.addEventListener('click', function (event) {
    var redirectButton = event.target.closest('[onclick*="window.top.location"]');
    if (!redirectButton) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    navigate('hub');
  }, true);
  window.navTo = navigate;
  window.navToHub = function () { navigate('hub'); };
});
</script>
`

const supabaseSessionScript = `
<script>
(function () {
  if (!window.supabase || window.supabase.__portalAuthPatched) return;
  var createClient = window.supabase.createClient.bind(window.supabase);
  window.supabase.createClient = function (url, key, options) {
    var config = options || {};
    var auth = Object.assign({}, config.auth || {}, {
      autoRefreshToken: true,
      detectSessionInUrl: false,
      persistSession: true,
      storage: window.localStorage
    });
    return createClient(url, key, Object.assign({}, config, { auth: auth }));
  };
  window.supabase.__portalAuthPatched = true;
})();
</script>
`

const boardKitScript = `<style data-academy-board-kit>${boardKitCss}</style>
<script data-academy-board-kit>${boardKitJs.replace(/<\/script/gi, '<\\/script')}</script>
`

// Legacy pages run inside srcdoc iframes, so resolve the engine to an absolute same-origin URL for their workers.
const engineScript = `<script data-gambit-engine>window.__GAMBIT_ENGINE_URL__=${JSON.stringify(new URL(engineUrl, window.location.href).href).replace(/</g, '\\u003c')};</script>
`

function injectBoardKit(html) {
  if (html.includes('data-academy-board-kit')) return html
  const headEnd = html.toLowerCase().indexOf('</head>')
  if (headEnd === -1) return `${boardKitScript}${engineScript}${html}`
  return `${html.slice(0, headEnd)}${boardKitScript}${engineScript}${html.slice(headEnd)}`
}

function preparePage(html) {
  const withSessionStorage = injectBoardKit(
    html.replace(
      /(<script\b[^>]*src=["'][^"']*supabase[^"']*["'][^>]*>\s*<\/script>)/i,
      `$1${supabaseSessionScript}`,
    ),
  )
  const bodyEnd = withSessionStorage.toLowerCase().lastIndexOf('</body>')
  if (bodyEnd === -1) return `${withSessionStorage}${integrationScript}`
  return `${withSessionStorage.slice(0, bodyEnd)}${integrationScript}${withSessionStorage.slice(bodyEnd)}`
}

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
  return { id: String(student.id), f_name: student.f_name, l_name: student.l_name }
}

function AuthProvider({ children }) {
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
        error: 'We could not verify your saved session. Check your connection and try again.',
        loading: false,
        session,
        student: null,
      })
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
      throw new Error('Student sign-in service is unreachable. The verify-student Edge Function may not be deployed yet.')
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
    const student = {
      id: String(data.student.id),
      f_name: data.student.f_name,
      l_name: data.student.l_name,
    }
    localStorage.setItem('gambit_current_student', JSON.stringify(student))
    setAuth({ error: null, loading: false, session: sessionData.session, student })
    return { students: null }
  }, [])

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    verifiedAuthUserId.current = null
    clearLegacyStudent()
    setAuth({ error: null, loading: false, session: null, student: null })
  }, [])

  const retryVerification = useCallback(() => {
    if (auth.session) void hydrateSession(auth.session)
  }, [auth.session, hydrateSession])

  return (
    <AuthContext.Provider value={{ ...auth, login, logout, retryVerification }}>
      {children}
    </AuthContext.Provider>
  )
}

function formatDob(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return digits
}

function LoginBackdrop() {
  return (
    <div
      className="auth-backdrop"
      aria-hidden="true"
      style={{ backgroundImage: `url(${import.meta.env.BASE_URL}login-background.webp)` }}
    />
  )
}

function StudentLogin({ onAuthenticated }) {
  const { error: sessionError, login } = useAuth()
  const [phone, setPhone] = useState('')
  const [dob, setDob] = useState('')
  const [profiles, setProfiles] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [error, setError] = useState(sessionError)
  const [submitting, setSubmitting] = useState(false)

  async function handleFormSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await login(phone, dob, selectedStudentId)
      if (result.students) {
        setProfiles(result.students)
        setSelectedStudentId(result.students[0]?.id || '')
      } else {
        setProfiles([])
        onAuthenticated()
      }
    } catch (loginError) {
      console.error('Student sign-in failed', loginError)
      setError(loginError.message || 'Unable to sign in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-screen">
      <LoginBackdrop />
      <div className="auth-content">
        <section className="auth-card" aria-labelledby="login-title">
          <div className="auth-card-head">
            <img
              className="auth-card-logo"
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt="Gambit Chess Academy"
            />
            <p className="auth-eyebrow">Gambit Chess Academy</p>
            <h1 id="login-title">Student Portal</h1>
            <p className="auth-description">Sign in with the registered parent mobile and student date of birth.</p>
          </div>
          <form className="auth-form" onSubmit={handleFormSubmit}>
            <label>
              <span>Registered mobile</span>
              <input
                autoComplete="tel"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                pattern="[0-9]{10}"
                required
                type="tel"
                value={phone}
              />
            </label>
            <label>
              <span>Student date of birth</span>
              <input
                autoComplete="bday"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) => setDob(formatDob(event.target.value))}
                placeholder="DD/MM/YYYY"
                required
                type="text"
                value={dob}
              />
            </label>
            {profiles.length > 0 && (
              <fieldset className="profile-picker">
                <legend>Select student</legend>
                {profiles.map((profile) => (
                  <label className="profile-option" key={profile.id}>
                    <input
                      checked={selectedStudentId === profile.id}
                      name="student-profile"
                      onChange={() => setSelectedStudentId(profile.id)}
                      type="radio"
                      value={profile.id}
                    />
                    <span>{`${profile.f_name || ''} ${profile.l_name || ''}`.trim()}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <div className="auth-actions">
              <button className="auth-submit" disabled={submitting} type="submit">
                {submitting ? 'Verifying…' : profiles.length > 0 ? 'Enter portal' : 'Verify & sign in'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}

function SessionRecovery() {
  const { error, loading, logout, retryVerification } = useAuth()
  const [logoutError, setLogoutError] = useState('')

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
    } catch (logoutFailure) {
      console.error('Unable to end the Supabase session', logoutFailure)
      setLogoutError('Unable to sign out. Please try again.')
    }
  }

  return (
    <main className="auth-screen">
      <LoginBackdrop />
      <div className="auth-content">
        <section className="auth-card" aria-labelledby="session-recovery-title">
          <div className="auth-card-head">
            <p className="auth-eyebrow">Gambit Chess Academy</p>
            <h1 id="session-recovery-title">Checking your session</h1>
            <p className="auth-description">{error}</p>
          </div>
          {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
          <div className="auth-actions" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="auth-submit" disabled={loading} onClick={retryVerification} type="button">
              {loading ? 'Checking…' : 'Retry'}
            </button>
            <button className="auth-submit" disabled={loading} onClick={handleLogout} type="button">
              Sign out
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}

function App() {
  const [activePageId, setActivePageId] = useState('hub')
  const [availableStudentCount, setAvailableStudentCount] = useState(0)
  const [incomingChallenge, setIncomingChallenge] = useState(null)
  const [portalNotice, setPortalNotice] = useState('')
  const frameRef = useRef(null)
  const presenceChannelRef = useRef(null)
  const handledChallengeIds = useRef(new Set())
  const { loading, logout, session, student } = useAuth()
  const activePage = pages.find((page) => page.id === activePageId) ?? pages[0]
  const studentId = student?.id
  const studentName = `${student?.f_name || ''} ${student?.l_name || ''}`.trim() || 'Student'

  const handleHostedChallengeAccept = useCallback(async (acceptedChallenge, channel) => {
    const matchId = String(acceptedChallenge.matchId || '')
    if (!matchId || handledChallengeIds.current.has(matchId)) return
    handledChallengeIds.current.add(matchId)

    try {
      const hostColor = acceptedChallenge.hostColor === 'black' ? 'b' : 'w'
      const targetColor = acceptedChallenge.targetColor === 'white' ? 'w' : 'b'
      const baseMin = Number(acceptedChallenge.baseMin)
      const increment = Number(acceptedChallenge.incSec)
      const targetId = String(acceptedChallenge.toId || '')
      const targetName = String(acceptedChallenge.toName || 'Student')
      if (!targetId || !Number.isFinite(baseMin) || baseMin <= 0 || !Number.isFinite(increment) || increment < 0) {
        throw new Error('The accepted challenge contains invalid match settings.')
      }

      const totalSeconds = baseMin * 60
      const isWhite = hostColor === 'w'
      const match = {
        id: matchId,
        white_id: isWhite ? String(studentId) : targetId,
        white_name: isWhite ? studentName : targetName,
        black_id: isWhite ? targetId : String(studentId),
        black_name: isWhite ? targetName : studentName,
        time_control: totalSeconds,
        increment,
        white_time_remaining: totalSeconds,
        black_time_remaining: totalSeconds,
        status: 'in_progress',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        pgn: '',
      }
      const { error: closeError } = await supabase
        .from('online_games')
        .update({ status: 'aborted', result: '*', result_reason: 'Superseded by new match' })
        .or(`white_id.eq.${match.white_id},black_id.eq.${match.white_id}`)
        .eq('status', 'in_progress')
      if (closeError) console.error('Unable to close the previous online match', closeError)

      const { error: upsertError } = await supabase
        .from('online_games')
        .upsert(match, { onConflict: 'id' })
      if (upsertError) throw upsertError

      const matchStart = {
        matchId,
        hostId: String(studentId),
        hostName: studentName,
        targetId,
        targetColor,
        hostColor,
        whiteId: match.white_id,
        whiteName: match.white_name,
        blackId: match.black_id,
        blackName: match.black_name,
        totalSec: totalSeconds,
        incSec: increment,
      }
      localStorage.setItem('gambit_active_online_match_id', matchId)
      localStorage.setItem(`gambit_pending_online_match_${studentId}`, JSON.stringify({
        matchId,
        color: hostColor,
        opponentName: targetName,
        totalSec: totalSeconds,
        incSec: increment,
        whiteId: match.white_id,
        whiteName: match.white_name,
        blackId: match.black_id,
        blackName: match.black_name,
      }))

      const sendStatus = await channel.send({
        type: 'broadcast',
        event: 'match-start',
        payload: matchStart,
      })
      if (sendStatus !== 'ok') throw new Error('The opponent could not be notified that the match is starting.')
      setActivePageId('online')
    } catch (error) {
      handledChallengeIds.current.delete(matchId)
      console.error('Unable to start the accepted online match', error)
      setPortalNotice('Unable to start the match. Please try again from Play Online.')
    }
  }, [studentId, studentName])

  async function acceptIncomingChallenge() {
    if (!incomingChallenge || !studentId) return
    const storageKey = `gambit_pending_accepted_challenge_${studentId}`
    try {
      localStorage.setItem(storageKey, JSON.stringify(incomingChallenge))
      setIncomingChallenge(null)
      setActivePageId('online')
    } catch (error) {
      console.error('Unable to save the accepted challenge', error)
      setPortalNotice('Unable to accept this challenge. Please try again.')
    }
  }

  async function declineIncomingChallenge() {
    if (!incomingChallenge || !studentId || !presenceChannelRef.current) return
    try {
      const status = await presenceChannelRef.current.send({
        type: 'broadcast',
        event: 'challenge-reject',
        payload: {
          fromId: String(studentId),
          toId: String(incomingChallenge.fromId),
          matchId: incomingChallenge.matchId,
        },
      })
      if (status !== 'ok') throw new Error('The challenger could not be notified.')
      setIncomingChallenge(null)
    } catch (error) {
      console.error('Unable to decline the matchmaking challenge', error)
      setPortalNotice('Unable to decline this challenge. Please try again.')
    }
  }

  useEffect(() => {
    document.title = `Gambit Chess Academy | ${activePage.title}`
  }, [activePage.title])

  useEffect(() => {
    if (!session || !studentId || activePageId === 'online') return undefined

    const channel = supabase.channel('gambit-online-arena', {
      config: { presence: { key: String(studentId) } },
    })
    presenceChannelRef.current = channel
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState()
      const count = Object.entries(state).filter(([presenceKey, presences]) => (
        String(presenceKey) !== String(studentId) &&
        Array.isArray(presences) &&
        presences.some((presence) => presence.status === 'Available') &&
        !presences.some((presence) => presence.status === 'Playing')
      )).length
      setAvailableStudentCount(count)
    })
    channel.on('broadcast', { event: 'challenge-invite' }, (message) => {
      const invite = message.payload
      if (
        activePageId !== 'online' &&
        String(invite?.toId) === String(studentId) &&
        invite?.matchId &&
        invite?.fromId
      ) {
        setIncomingChallenge((current) => current || invite)
      }
    })
    channel.on('broadcast', { event: 'challenge-reject' }, (message) => {
      const rejection = message.payload
      if (String(rejection?.toId) !== String(studentId) || !rejection?.fromId) return

      const storageKey = `gambit_challenge_limits_${studentId}`
      try {
        const saved = localStorage.getItem(storageKey)
        const limits = saved ? JSON.parse(saved) : {}
        const current = limits[String(rejection.fromId)]
        limits[String(rejection.fromId)] = {
          sentAt: Array.isArray(current?.sentAt) ? current.sentAt : [],
          cooldownUntil: Date.now() + 30 * 1000,
        }
        localStorage.setItem(storageKey, JSON.stringify(limits))
      } catch (error) {
        console.error('Unable to save the matchmaking cooldown', error)
      }
    })
    channel.on('broadcast', { event: 'challenge-accept' }, (message) => {
      const acceptedChallenge = message.payload
      if (
        activePageId !== 'online' &&
        String(acceptedChallenge?.fromId) === String(studentId)
      ) {
        void handleHostedChallengeAccept(acceptedChallenge, channel)
      }
    })
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        const { error } = await channel.track({
          id: String(studentId),
          name: studentName,
          status: 'Available',
          matchId: null,
          onlineAt: new Date().toISOString(),
        })
        if (error) console.error('Unable to publish student online status', error)
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Unable to connect student online status channel', status)
      }
    })

    return () => {
      if (presenceChannelRef.current === channel) presenceChannelRef.current = null
      supabase.removeChannel(channel).catch((error) => {
        console.error('Unable to clear student online status channel', error)
      })
    }
  }, [activePageId, handleHostedChallengeAccept, session, studentId, studentName])

  useEffect(() => {
    function handlePageMessage(event) {
      if (
        event.source !== frameRef.current?.contentWindow ||
        event.origin !== window.location.origin
      ) {
        return
      }

      const { type, page } = event.data ?? {}
      if (type === 'GET_STUDENT') {
        if (session && student) {
          event.source.postMessage(
            { type: 'RESTORE_STUDENT', student },
            window.location.origin,
          )
        }
        return
      }

      if (type === 'STUDENT_LOGGED_OUT') {
        setActivePageId('hub')
        logout().catch((error) => {
          console.error('Unable to end the Supabase session', error)
        })
        return
      }

      if (type !== 'REACT_PORTAL_NAVIGATE' && type !== 'NAVIGATE') return
      if (session && student && pages.some((candidate) => candidate.id === page)) {
        setActivePageId(page)
      }
    }

    window.addEventListener('message', handlePageMessage)
    return () => window.removeEventListener('message', handlePageMessage)
  }, [logout, session, student])

  useEffect(() => {
    if (activePageId !== 'hub') return
    frameRef.current?.contentWindow?.postMessage(
      { type: 'PORTAL_AVAILABLE_STUDENT_COUNT', count: availableStudentCount },
      window.location.origin,
    )
  }, [activePageId, availableStudentCount])

  useEffect(() => {
    if (!portalNotice) return undefined
    const timeout = window.setTimeout(() => setPortalNotice(''), 6000)
    return () => window.clearTimeout(timeout)
  }, [portalNotice])

  if (loading) {
    return (
      <main className="auth-screen">
        <LoginBackdrop />
        <p className="auth-loading" role="status">Checking your student session…</p>
      </main>
    )
  }

  if (session && !student) {
    return <SessionRecovery />
  }

  if (!session || !student) {
    return <StudentLogin onAuthenticated={() => setActivePageId('hub')} />
  }

  return (
    <main className="portal-shell">
      <iframe
        key={activePage.id}
        ref={frameRef}
        className="portal-frame"
        title={activePage.title}
        srcDoc={preparePage(activePage.html)}
        onLoad={() => {
          if (activePageId === 'hub') {
            frameRef.current?.contentWindow?.postMessage(
              { type: 'PORTAL_AVAILABLE_STUDENT_COUNT', count: availableStudentCount },
              window.location.origin,
            )
          }
        }}
        sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
      />
      {incomingChallenge && (
        <div className="challenge-overlay">
          <section className="challenge-dialog" role="dialog" aria-modal="true" aria-labelledby="challenge-title">
            <div className="challenge-icon" aria-hidden="true">⚔️</div>
            <h2 id="challenge-title">Match Invitation!</h2>
            <p className="challenge-from">{incomingChallenge.fromName || 'A student'} challenged you to a match!</p>
            <p className="challenge-details">
              {incomingChallenge.baseMin} min + {incomingChallenge.incSec}s · Playing as {incomingChallenge.targetColor}
            </p>
            <div className="challenge-actions">
              <button className="challenge-accept" onClick={acceptIncomingChallenge} type="button">Accept</button>
              <button className="challenge-decline" onClick={declineIncomingChallenge} type="button">Decline</button>
            </div>
          </section>
        </div>
      )}
      {portalNotice && <div className="portal-notice" role="status">{portalNotice}</div>}
    </main>
  )
}

export default App

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      const appBase = new URL(import.meta.env.BASE_URL, document.baseURI)
      const workerUrl = new URL('service-worker.js', appBase)
      navigator.serviceWorker
        .register(workerUrl.href, { scope: appBase.pathname, updateViaCache: 'none' })
        .then((registration) => {
          const checkForUpdate = () => {
            if (!navigator.onLine) return
            registration.update().catch(() => {})
          }
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkForUpdate()
          })
          window.addEventListener('online', checkForUpdate)
        })
        .catch((error) => {
          console.error('Unable to register the student portal service worker', error)
        })
    },
    { once: true },
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
