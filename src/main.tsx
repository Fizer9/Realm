import {library} from './composition/library'
import {LibraryContext} from './ui/library'
import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import './mobile.css'
import './ui/realm.css'

const companion = new URLSearchParams(location.search).get('window') === 'companion'
document.documentElement.classList.toggle('companion-window', companion)
const Screen = companion
  ? lazy(() => import('./ui/Elemental').then(m => ({ default: m.Elemental })))
  : lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={null}><LibraryContext value={library}><Screen /></LibraryContext></Suspense></StrictMode>)
