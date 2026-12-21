import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { rooms, destinations, type Space } from './navigation/rooms'
import { HallArt, HallControls, useHallMotion } from './scene/HallArt'
import { Icon } from './ui/Icon'
import { RecentReading } from './ui/RecentReading'
import { CompanionSpace } from './ui/Elemental'
import { useSpaces } from './navigation/useSpaces'
import { RoomStudy } from './ui/RoomStudy'
import { Workspace } from './ui/Workspace'
import { UpdateNotice } from './ui/UpdateNotice'
import type { LibraryHandle } from './ui/StoredLibrary'
const StoredLibrary = lazy(() => import('./ui/StoredLibrary').then(m=>({default:m.StoredLibrary})))
const spaces:Space[]=['hall',...destinations]
const compactNames: Partial<Record<Space,string>> = { hall:'Дом', library:'Книги', observatory:'Звёзды', mastery:'Навыки' }
export default function App() {
  const {space,visited,navigate,escapeHint}=useSpaces()
  const inHall=space==='hall'
  const motion=useHallMotion(inHall)
  const [drafts,setDrafts]=useState({forge:'',mastery:''})
  const [unsaved,setUnsaved]=useState(false)
  const [target,setTarget]=useState<string>('')
  const library = useRef<LibraryHandle>(null)
  const previous=useRef(space)
  useLayoutEffect(()=>{
    if(space===previous.current)return
    const focus=inHall
      ? document.querySelector<HTMLElement>('[data-space-link="'+previous.current+'"]')
      : document.getElementById('title-'+space)
    previous.current=space
    focus?.focus({preventScroll:true})
  },[space,inHall])
  function openPage(id:string){setTarget(id);navigate('library')}
  return <main ref={motion.app} className="app" data-space={space} data-paused={motion.paused}>
    <header className="top" hidden={!inHall}>
      <svg className="crest" aria-hidden="true" viewBox="0 0 40 46" fill="none" stroke="currentColor">
        <path d="M20 1 35 23 20 45 5 23Z M20 6V40 M1 23H39 M10 12 30 34M10 34 30 12"/>
        <circle cx="20" cy="23" r="14"/><path fill="currentColor" d="m20 6 3 14 12 3-12 3-3 14-3-14-12-3 12-3Z"/>
      </svg><div className="brand">Realm</div>
      {motion.available&&<HallControls motion={motion}/>}
    </header>
    <section className="stage" hidden={!inHall} aria-label="Центральный зал">
      <HallArt motion={motion}/>
      <div className="scene-title"><span>Башня над облаками</span><h1><span>Обитель</span> <em>архимага</em></h1>
        {inHall&&<RecentReading open={openPage}/>}
      </div>
    </section>
    {destinations.filter(key=>visited.includes(key)).map(key=>
      <Workspace key={key} room={key} active={space===key} inline={key==='library'}>
        {key==='library'?<Suspense fallback={<p>Открывается библиотека…</p>}><StoredLibrary ref={library} report={setUnsaved} target={target} consumed={()=>setTarget('')} active={space==='library'}/></Suspense>:
          key==='companion'?<CompanionSpace/>:
          <RoomStudy room={key} active={space===key} open={openPage} value={key==='observatory'?'':drafts[key]} update={value=>setDrafts(s=>({...s,[key]:value}))}/>}
      </Workspace>)}
    <nav className="dock" aria-label="Пространства">
      <span aria-hidden="true" className="dock-indicator" style={{transform:'translateX('+spaces.indexOf(space)*100+'%)'}}/>
      {spaces.map(key=>
      <button key={key} data-space-link={key} aria-current={space===key?'page':undefined} onClick={()=>navigate(key)}
        onPointerEnter={event=>{if(event.pointerType!=='touch')motion.preview(key)}}
        onPointerLeave={()=>motion.preview('hall')}
        onFocus={event=>{if(event.currentTarget.matches(':focus-visible'))motion.preview(key)}}
        onBlur={()=>motion.preview('hall')}>
        <Icon name={key}/>
        <span className="space-name">{key==='hall'?'Обитель':rooms[key].short}</span>
        {compactNames[key] && <span className="space-compact">{compactNames[key]}</span>}
      </button>)}</nav>
    {unsaved&&space!=='library'&&<button className="unsaved-return" onClick={()=>navigate('library')}>Есть несохранённый текст · Вернуться в библиотеку</button>}
    {escapeHint&&<p className="escape-hint" role="status">Ещё раз Esc — вернуться в Обитель</p>}
    {import.meta.env.MODE==='pages' && <UpdateNotice prepare={async()=>{
      if ((drafts.forge || drafts.mastery) && !window.confirm('Черновики в Кузнице и Навыках исчезнут при перезагрузке. Продолжить?')) return false
      return library.current?.prepareUpdate() ?? true
    }}/>}
  </main>
}
