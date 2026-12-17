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
import { UpdateNotice } from './ui/UpdateNotice'
import type { LibraryHandle } from './ui/StoredLibrary'
const StoredLibrary = lazy(() => import('./ui/StoredLibrary').then(m=>({default:m.StoredLibrary})))
import type { Intensity } from './effects/particles'
const compactNames: Partial<Record<Space,string>> = { hall:'Дом', library:'Книги', observatory:'Звёзды', mastery:'Навыки' }
export default function App() {
  const [settings,setSettings]=useState(false)
  const state = useHall()
  const active = useActivity()
  const reduced = !!useReducedMotion()
  const {space,visited,navigate,escapeHint}=useSpaces()
  const inHall=space==='hall'
  const [renderer,setRenderer]=useState('Инициализация WebGL')
  const [drafts,setDrafts]=useState({forge:'',mastery:''})
  const [unsaved,setUnsaved]=useState(false)
  const [target,setTarget]=useState<string>('')
  const library = useRef<LibraryHandle>(null)
  const hallTrigger=useRef<HTMLElement|null>(null)
  const previous=useRef(space)
  const choose=useCallback((next:Space)=>{
    if(next===space)return
    if(inHall && document.activeElement instanceof HTMLElement)hallTrigger.current=document.activeElement
    if(useHall.getState().sound)void chime(next==='hall'?'close':'open')
    setSettings(false)
    navigate(next)
  },[space,inHall,navigate])
  useLayoutEffect(()=>{
    if(space===previous.current)return
    previous.current=space
    const focus=inHall?hallTrigger.current:document.getElementById('title-'+space)
    focus?.focus({preventScroll:true})
  },[space,inHall])
  return <main className="app" data-space={space} data-active={active&&inHall} data-effects={state.intensity} data-reduced={reduced}>
    <header className="top" hidden={!inHall}><span className="crest" aria-hidden="true">✧</span><div className="brand">Realms of Mastery <em>2.0</em></div>
      <button className="hall-settings" aria-controls="effects" aria-expanded={settings} onClick={()=>setSettings(!settings)}>Эффекты</button>
      <div className="controls" id="effects" data-expanded={settings}><label>Огоньки <select aria-label="Интенсивность эффектов" value={state.intensity} onChange={e => state.effects(Number(e.target.value) as Intensity)}>
        <option value="0">Выключено</option><option value="50">50%</option><option value="100">100%</option></select></label>
      <button aria-pressed={state.sound} onClick={() => { if (!state.sound) void chime('kindle'); state.toggleSound() }}>♪ Звук</button>
      <button aria-pressed={state.reduce} onClick={state.toggleMotion}>Меньше движения</button>
      <button className="diagnostics-toggle" aria-pressed={state.diagnostics} onClick={state.toggleDiagnostics}>Диагностика</button></div></header>
    <section className="stage" hidden={!inHall} data-focus="" aria-label="Центральный зал">
      <div className="hall-frame"><Camera focused={false} origin="50% 50%" reduced={reduced}>
        <HallArt choose={choose}/><Embers intensity={state.intensity} active={active&&inHall} reduced={reduced} report={setRenderer}/>
      </Camera>
      <HallLabels choose={choose}/></div>
      <div className="scene-title"><span>Личная обитель</span><h1>Величие архимага</h1><p>Башня над облаками</p></div>
      {state.diagnostics && <Diagnostics active={active&&inHall} renderer={renderer}/>}
    </section>
    {destinations.filter(key=>visited.includes(key)).map(key=>
      <Workspace key={key} room={key} active={space===key} inline={key==='library'}>
        {key==='library'?<Suspense fallback={<p>Открывается библиотека…</p>}><StoredLibrary ref={library} report={setUnsaved} target={target} consumed={()=>setTarget('')} active={space==='library'}/></Suspense>:
          key==='companion'?<CompanionSpace/>:
          <RoomStudy room={key} libraryRef={library} active={space===key} open={id=>{setTarget(id);choose('library')}} value={key==='observatory'?'':drafts[key]} update={value=>setDrafts(s=>({...s,[key]:value}))}/>}
      </Workspace>)}
    <nav className="dock" aria-label="Пространства">{(['hall',...destinations] as const).map(key=>
      <button key={key} data-space-link={key} aria-current={space===key?'page':undefined} onClick={()=>choose(key)}>
        <i aria-hidden="true">{key==='hall'?'⌂':rooms[key].glyph}</i>
        <span className="space-name">{key==='hall'?'Обитель':rooms[key].short}</span>
        {compactNames[key] && <span className="space-compact">{compactNames[key]}</span>}
      </button>)}</nav>
    {unsaved&&space!=='library'&&<button className="unsaved-return" onClick={()=>choose('library')}>Есть несохранённый текст · Вернуться в библиотеку</button>}
    {escapeHint&&<p className="escape-hint" role="status">Ещё раз Esc — вернуться в Обитель</p>}
    {import.meta.env.MODE==='pages' && <UpdateNotice prepare={async()=>{
      if ((drafts.forge || drafts.mastery) && !window.confirm('Черновики в Кузнице и Навыках исчезнут при перезагрузке. Продолжить?')) return false
      return library.current?.prepareUpdate() ?? true
    }}/>}
  </main>
}
