import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import './mobile.css'

if (import.meta.env.MODE === 'pages' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
    .catch(error => console.error('Не удалось подготовить автономный режим', error))
}

const companion = new URLSearchParams(location.search).get('window') === 'companion'
document.documentElement.classList.toggle('companion-window', companion)
const Screen = companion
  ? lazy(() => import('./ui/Elemental').then(m => ({ default: m.Elemental })))
  : lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={null}><Screen /></Suspense></StrictMode>)
