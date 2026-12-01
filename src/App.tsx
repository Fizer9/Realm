import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Camera, useReducedMotion } from './scene/Camera'
import { BookPreview } from './scene/BookPreview'
import type { JSONContent } from '@tiptap/react'
import { rooms, destinations, type Destination } from './navigation/rooms'
import { useHall } from './navigation/store'
import { HallArt } from './scene/HallArt'
import { HallLabels } from './scene/HallLabels'
import { Embers } from './effects/Embers'
import { Diagnostics } from './effects/Diagnostics'
import { useActivity } from './effects/useActivity'
import { chime } from './effects/sound'
import { openCompanion } from './system/windows'
import { RoomStudy } from './ui/RoomStudy'
import { Workspace } from './ui/Workspace'
import type { Intensity } from './effects/particles'
const Grimoire = lazy(() => import('./ui/Grimoire').then(m => ({ default: m.Grimoire })).catch(() => ({ default: BookPreview })))
export default function App() {
  const state = useHall()
  const active = useActivity()
  const reduced = !!useReducedMotion()
  const [panel, setPanel] = useState(false)
  const [renderer, setRenderer] = useState('Инициализация WebGL')
  const [message, setMessage] = useState('')
  const [drafts, setDrafts] = useState({ forge: '', mastery: '' })
  const book = useRef<JSONContent | null>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const lastOrigin = useRef('50% 50%')
  const choose = useCallback((destination: Destination) => {
    const { sound, open } = useHall.getState()
    if (sound) void chime('open')
    if (destination === 'companion') {
      void openCompanion().catch(e => setMessage(e instanceof Error ? e.message : 'Не удалось открыть окно спутника.'))
      return
    }
    setMessage('')
    trigger.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement : document.querySelector('[data-destination="' + destination + '"]')
    lastOrigin.current = rooms[destination].x + '% ' + rooms[destination].y + '%'
    open(destination)
  }, [])
  const close = useCallback(() => {
    if (useHall.getState().sound) void chime('close')
    setPanel(false)
    useHall.getState().open(null)
    requestAnimationFrame(() => {
      const previous = trigger.current
      const key = previous?.dataset.destination
      const target = previous?.isConnected ? previous : document.querySelector<HTMLElement>('[data-destination="' + key + '"]')
      target?.focus()
    })
  }, [])
  useEffect(() => {
    if (!state.room) return
    const timer = window.setTimeout(() => setPanel(true), reduced ? 0 : 235)
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    window.addEventListener('keydown', escape)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', escape) }
  }, [state.room, reduced, close])
  const room = state.room
  return <main className="app" data-active={active} data-effects={state.intensity}>
    <header className="top"><span className="crest" aria-hidden="true">✧</span><div className="brand">Realms of Mastery <em>2.0</em></div>
      <div className="controls"><label>Огоньки <select aria-label="Интенсивность эффектов" value={state.intensity} onChange={e => state.effects(Number(e.target.value) as Intensity)}>
        <option value="0">Выключено</option><option value="50">50%</option><option value="100">100%</option></select></label>
      <button aria-pressed={state.sound} onClick={() => { if (!state.sound) void chime('kindle'); state.toggleSound() }}>♪ Звук</button>
      <button aria-pressed={state.diagnostics} onClick={state.toggleDiagnostics}>Диагностика</button></div></header>
    <section className="stage" data-focus={room ?? ''} aria-label="Центральный зал">
      <div className="hall-frame"><Camera focused={!!room} origin={lastOrigin.current} reduced={reduced}>
        <HallArt choose={choose}/><Embers intensity={state.intensity} active={active} reduced={reduced} report={setRenderer}/>
      </Camera>
      {!room && <HallLabels choose={choose}/>}</div>
      {!room && <div className="scene-title"><span>Личная обитель</span><h1>Величие архимага</h1><p>Башня над облаками</p></div>}
      {state.diagnostics && <Diagnostics active={active} renderer={renderer}/>}
      {message && <div className="notice" role="status">{message}<button aria-label="Скрыть сообщение" onClick={() => setMessage('')}>×</button></div>}
    </section>
    <nav className="dock" aria-label="Быстрый доступ">{destinations.map(key =>
      <button key={key} onClick={() => choose(key)}><i aria-hidden="true">{rooms[key].glyph}</i>{rooms[key].short}</button>)}</nav>
    {room && panel && <Workspace key={room} room={room} size={state.size} resize={state.resize} close={close}>
      {room === 'library' ? <Suspense fallback={<p>Открывается гримуар…</p>}><Grimoire draft={book.current} save={value => { book.current = value }}/></Suspense>
        : <RoomStudy room={room} value={room === 'observatory' ? '' : drafts[room]} update={value => setDrafts(s => ({ ...s, [room]: value }))}/>}
    </Workspace>}
  </main>
}
