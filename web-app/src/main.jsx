import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from './auth/AuthProvider.jsx'
import './index.css'
import App from './App.jsx'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      const appBase = new URL(import.meta.env.BASE_URL, document.baseURI)
      const workerUrl = new URL('service-worker.js', appBase)

      navigator.serviceWorker
        .register(workerUrl.href, { scope: appBase.pathname })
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
