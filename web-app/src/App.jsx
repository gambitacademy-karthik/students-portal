import { useEffect, useRef, useState } from 'react'
import blindfoldPage from '../../legacy-reference/Blind fold game V1.1.html?raw'
import hubPage from '../../legacy-reference/Main Hub V2.7.html?raw'
import computerPage from '../../legacy-reference/Students Portal Computer V1.8.html?raw'
import onlinePage from '../../legacy-reference/Students Portal Online V1.4.html?raw'
import practicePage from '../../legacy-reference/Students Portal PracticeV1.3.html?raw'
import puzzlesPage from '../../legacy-reference/Students Portal Puzzles V3.3.html?raw'
import studiesPage from '../../legacy-reference/Students Portal Studies V2.8.html?raw'
import './App.css'

const pages = [
  { id: 'hub', label: 'Home', title: 'Student Portal', html: hubPage },
  { id: 'puzzles', label: 'Puzzles', title: 'Tactical Puzzles', html: puzzlesPage },
  { id: 'studies', label: 'Studies', title: 'Curriculum Studies', html: studiesPage },
  { id: 'practice', label: 'Practice', title: 'Practice Sessions', html: practicePage },
  { id: 'computer', label: 'Play vs Computer', title: 'Play vs Computer', html: computerPage },
  { id: 'online', label: 'Play Online', title: 'Play Online', html: onlinePage },
  { id: 'blindfold', label: 'Blindfold', title: 'Blindfold Chess Memory', html: blindfoldPage },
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

function preparePage(html) {
  const bodyEnd = html.toLowerCase().lastIndexOf('</body>')
  if (bodyEnd === -1) return `${html}${integrationScript}`
  return `${html.slice(0, bodyEnd)}${integrationScript}${html.slice(bodyEnd)}`
}

function App() {
  const [activePageId, setActivePageId] = useState('hub')
  const frameRef = useRef(null)
  const activePage = pages.find((page) => page.id === activePageId) ?? pages[0]

  useEffect(() => {
    document.title = `Gambit Chess Academy | ${activePage.title}`
  }, [activePage.title])

  useEffect(() => {
    function handlePageMessage(event) {
      if (event.source !== frameRef.current?.contentWindow) return

      const { type, page } = event.data ?? {}
      if (type === 'STUDENT_LOGGED_OUT') {
        setActivePageId('hub')
        return
      }

      if (type !== 'REACT_PORTAL_NAVIGATE' && type !== 'NAVIGATE') return
      if (pages.some((candidate) => candidate.id === page)) {
        setActivePageId(page)
      }
    }

    window.addEventListener('message', handlePageMessage)
    return () => window.removeEventListener('message', handlePageMessage)
  }, [])

  return (
    <main className="portal-shell">
      <header className="portal-header">
        <a
          className="portal-brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault()
            setActivePageId('hub')
          }}
        >
          <span className="portal-brand-icon" aria-hidden="true">♟</span>
          <span>
            <strong>Gambit Chess Academy</strong>
            <small>Student Portal</small>
          </span>
        </a>
        <nav className="portal-navigation" aria-label="Student portal pages">
          {pages.map((page) => (
            <button
              key={page.id}
              type="button"
              className={page.id === activePageId ? 'portal-tab is-active' : 'portal-tab'}
              aria-pressed={page.id === activePageId}
              onClick={() => setActivePageId(page.id)}
            >
              {page.label}
            </button>
          ))}
        </nav>
      </header>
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
