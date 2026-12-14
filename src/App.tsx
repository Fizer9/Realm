import { lazy, Suspense, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Camera, useReducedMotion } from './scene/Camera'
import { rooms, destinations, type Space } from './navigation/rooms'
import { useHall } from './navigation/store'
import { HallArt } from './scene/HallArt'
import { HallLabels } from './scene/HallLabels'
import { Embers } from './effects/Embers'
import { Diagnostics } from './effects/Diagnostics'
import { useActivity } from './effects/useActivity'
import { chime } from './effects/sound'
import { CompanionSpace } from './ui/Elemental'
import { useSpaces } from './navigation/useSpaces'
import { RoomStudy } from './ui/RoomStudy'
import { Workspace } from './ui/Workspace'
const StoredLibrary = lazy(() => import('./ui/StoredLibrary').then(m=>({default:m.StoredLibrary})))
import type { Intensity } from './effects/particles'
export default function App() {
  const state = useHall()
  const active = useActivity()
  const reduced = !!useReducedMotion()
  const {space,visited,navigate,escapeHint}=useSpaces()
  const inHall=space==='hall'
  const [renderer,setRenderer]=useState('Инициализация WebGL')
  const [drafts,setDrafts]=useState({forge:'',mastery:''})
  const hallTrigger=useRef<HTMLElement|null>(null)
  const previous=useRef(space)
  const choose=useCallback((next:Space)=>{
    if(next===space)return
    if(inHall && document.activeElement instanceof HTMLElement)hallTrigger.current=document.activeElement
    if(useHall.getState().sound)void chime(next==='hall'?'close':'open')
    navigate(next)
  },[space,inHall,navigate])
  useLayoutEffect(()=>{
    if(space===previous.current)return
    previous.current=space
    const focus=inHall?hallTrigger.current:document.getElementById('title-'+space)
    focus?.focus({preventScroll:true})
  },[space,inHall])
  return <main className="app" data-space={space} data-active={active&&inHall} data-effects={state.intensity}>
    <header className="top" hidden={!inHall}><span className="crest" aria-hidden="true">✧</span><div className="brand">Realms of Mastery <em>2.0</em></div>
      <div className="controls"><label>Огоньки <select aria-label="Интенсивность эффектов" value={state.intensity} onChange={e => state.effects(Number(e.target.value) as Intensity)}>
        <option value="0">Выключено</option><option value="50">50%</option><option value="100">100%</option></select></label>
      <button aria-pressed={state.sound} onClick={() => { if (!state.sound) void chime('kindle'); state.toggleSound() }}>♪ Звук</button>
      <button aria-pressed={state.diagnostics} onClick={state.toggleDiagnostics}>Диагностика</button></div></header>
    <section className="stage" hidden={!inHall} data-focus="" aria-label="Центральный зал">
      <div className="hall-frame"><Camera focused={false} origin="50% 50%" reduced={reduced}>
        <HallArt choose={choose}/><Embers intensity={state.intensity} active={active&&inHall} reduced={reduced} report={setRenderer}/>
      </Camera>
      <HallLabels choose={choose}/></div>
      <div className="scene-title"><span>Личная обитель</span><h1>Величие архимага</h1><p>Башня над облаками</p></div>
      {state.diagnostics && <Diagnostics active={active&&inHall} renderer={renderer}/>}
    </section>
    {destinations.filter(key=>visited.includes(key)).map(key=>
      <Workspace key={key} room={key} active={space===key}>
        {key==='library'?<Suspense fallback={<p>Открывается библиотека…</p>}><StoredLibrary active={space==='library'}/></Suspense>:
          key==='companion'?<CompanionSpace/>:
          <RoomStudy room={key} value={key==='observatory'?'':drafts[key]} update={value=>setDrafts(s=>({...s,[key]:value}))}/>}
      </Workspace>)}
    <nav className="dock" aria-label="Пространства">{(['hall',...destinations] as const).map(key=>
      <button key={key} data-space-link={key} aria-current={space===key?'page':undefined} onClick={()=>choose(key)}>
        <i aria-hidden="true">{key==='hall'?'⌂':rooms[key].glyph}</i>{key==='hall'?'Обитель':rooms[key].short}</button>)}</nav>
    {escapeHint&&<p className="escape-hint" role="status">Ещё раз Esc — вернуться в Обитель</p>}
  </main>
}
