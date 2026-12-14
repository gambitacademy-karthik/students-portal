import { useEffect, useRef, useState } from 'react'
import blindfoldPage from '../../legacy-reference/Blind fold game V1.1.html?raw'
import hubPage from '../../legacy-reference/Main Hub V2.7.html?raw'
import computerPage from '../../legacy-reference/Students Portal Computer V1.8.html?raw'
import onlinePage from '../../legacy-reference/Students Portal Online V1.4.html?raw'
import practicePage from '../../legacy-reference/Students Portal PracticeV1.3.html?raw'
import puzzlesPage from '../../legacy-reference/Students Portal Puzzles V3.3.html?raw'
import studiesPage from '../../legacy-reference/Students Portal Studies V2.8.html?raw'
import streakPage from '../../legacy-reference/Students Portal Streak V1.3.html?raw'
import trainingsPage from '../../legacy-reference/Students Training Portal V1.3.html?raw'
import { useAuth } from './auth/useAuth.js'
import StudentLogin from './components/StudentLogin.jsx'
import './App.css'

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
  function navigate(page) {
    window.parent.postMessage({ type: 'REACT_PORTAL_NAVIGATE', page: page }, '*');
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

function preparePage(html) {
  const withSessionStorage = html.replace(
    /(<script\b[^>]*src=["'][^"']*supabase[^"']*["'][^>]*>\s*<\/script>)/i,
    `$1${supabaseSessionScript}`,
  )
  const bodyEnd = withSessionStorage.toLowerCase().lastIndexOf('</body>')
  if (bodyEnd === -1) return `${withSessionStorage}${integrationScript}`
  return `${withSessionStorage.slice(0, bodyEnd)}${integrationScript}${withSessionStorage.slice(bodyEnd)}`
}

function App() {
  const [activePageId, setActivePageId] = useState('hub')
  const frameRef = useRef(null)
  const { loading, logout, session, student } = useAuth()
  const activePage = pages.find((page) => page.id === activePageId) ?? pages[0]

  useEffect(() => {
    document.title = `Gambit Chess Academy | ${activePage.title}`
  }, [activePage.title])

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

  if (loading) {
    return (
      <main className="auth-screen">
        <p className="auth-loading" role="status">Checking your student session…</p>
      </main>
    )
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
        sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
      />
    </main>
  )
}

export default App
