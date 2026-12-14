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
      if (type === 'GET_STUDENT') {
        let student
        try {
          student = JSON.parse(localStorage.getItem('gambit_current_student') || 'null')
        } catch (error) {
          console.error('Unable to restore the saved student session', error)
          return
        }
        if (student && typeof student === 'object') {
          event.source.postMessage({ type: 'RESTORE_STUDENT', student }, '*')
        }
        return
      }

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
