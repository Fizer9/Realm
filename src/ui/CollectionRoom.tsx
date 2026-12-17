import {useEffect,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState,type Ref,type MouseEvent as ReactMouseEvent,type PointerEvent as ReactPointerEvent} from 'react'
import {createPortal} from 'react-dom'
import {motion} from 'motion/react'
import {library,type Catalog,type Meta} from '../storage/client'
import {escapeLayers,useEscape} from '../navigation/useSpaces'
import {useReducedMotion} from '../scene/Camera'
import {between,defaults,forms,ordered,shelfLabel,width,type Item,type Kind} from '../storage/collection'
import {locationOf} from './Trash'
import {Binding,Crest} from './Binding'
import {LibraryDialog,ObjectDialog,type Change,type DialogAnchor,type DialogState} from './LibraryDialog'

type Subject={kind:Kind;item:Item;spineWidth?:number}
type Target={parent:string|null;before:string}
const group={case:'cases',shelf:'shelves',book:'books'} as const
const spineAction='Щёлкните, чтобы открыть · потяните, чтобы переставить'
type SpineHint={anchor:HTMLButtonElement;title:string;description:string;details:string[]}
type SpineHints={pointer:(hint:SpineHint|null)=>void;focus:(hint:SpineHint|null)=>void}

// The gallery wraps without row containers. Measure the shared foot line of
// each row in scroll coordinates, then place its wall and floor behind it.
function arrangeGallery(wall:HTMLElement,scenery:HTMLElement,cabinets:HTMLElement[]){
  const style=getComputedStyle(wall)
  const right=wall.clientWidth-parseFloat(style.paddingRight)
  const foreground=parseFloat(style.paddingBottom)
  const origin=wall.getBoundingClientRect().top-wall.scrollTop
  const lines=new Map<number,HTMLElement[]>()
  for(const cabinet of cabinets){
    const baseline=Math.round(cabinet.getBoundingClientRect().bottom-origin)
    const line=lines.get(baseline)??[]
    line.push(cabinet)
    lines.set(baseline,line)
  }
  // Complete all geometry reads before writing styles during live resize.
  const rows=Array.from(lines,([baseline,line])=>{
    const first=line[0],last=line[line.length-1]
    return {baseline,line,free:right-last.offsetLeft-last.offsetWidth,
      firstTop:first.offsetTop,firstCenter:first.offsetLeft+first.offsetWidth/2}
  })
  const contentHeight=Math.round((rows.at(-1)?.baseline??0)+foreground)
  const bottom=Math.max(wall.clientHeight,contentHeight)
  let top=0
  for(const [index,element] of Array.from(scenery.children).entries()){
    const bay=element as HTMLElement
    const row=rows[index]
    bay.hidden=!row
    if(!row)continue
    const {baseline,line,free,firstTop,firstCenter}=row
    for(const cabinet of line)cabinet.style.setProperty('--cabinet-shift',free>240?`${free/2}px`:'0px')
    const end=index===rows.length-1?bottom:baseline+foreground
    bay.style.top=top+'px'
    bay.style.height=end-top+'px'
    bay.style.setProperty('--floor',end-baseline+18+'px')
    // Use side lamps for a wide margin or one sconce above a shorter cabinet.
    const clearance=firstTop-top
    bay.toggleAttribute('data-lamps',free>300)
    bay.toggleAttribute('data-sconce',free<=240&&clearance>=180)
    bay.style.setProperty('--lamp-x',firstCenter+'px')
    bay.style.setProperty('--lamp-y',clearance/2+'px')
    top=end
  }
  return contentHeight
}

function SpineCard({ref,hidden}:{ref:Ref<SpineHints>;hidden:boolean}){
  const [pointer,setPointer]=useState<SpineHint|null>(null)
  const [focus,setFocus]=useState<SpineHint|null>(null)
  const card=useRef<HTMLDivElement>(null)
  const hint=hidden?null:pointer??focus
  useImperativeHandle(ref,()=>({pointer:setPointer,focus(next){if(next)setPointer(null);setFocus(next)}}),[])
  useLayoutEffect(()=>{
    const node=card.current
    const row=hint?.anchor.closest('.shelf-space')
    const gallery=row?.closest('.case-gallery')
    if(!node||!hint||!row||!gallery)return
    const position=()=>{
      const spine=hint.anchor.getBoundingClientRect(), shelf=row.getBoundingClientRect(), wall=gallery.getBoundingClientRect()
      const visible=hint.anchor.isConnected&&spine.right>shelf.left&&spine.left<shelf.right&&spine.bottom>wall.top&&spine.top<wall.bottom
      node.style.visibility=visible?'visible':'hidden'
      const {width,height}=node.getBoundingClientRect()
      const gutter=8
      const left=spine.left+(spine.width-width)/2
      const above=shelf.top-height-gutter
      const top=above>=gutter?above:shelf.bottom+gutter
      node.style.left=Math.max(gutter,Math.min(left,document.documentElement.clientWidth-width-gutter))+'px'
      node.style.top=Math.max(gutter,Math.min(top,document.documentElement.clientHeight-height-gutter))+'px'
    }
    position()
    document.addEventListener('scroll',position,true)
    window.addEventListener('resize',position)
    return ()=>{document.removeEventListener('scroll',position,true);window.removeEventListener('resize',position)}
  },[hint])
  return hint&&createPortal(<div className="spine-card" ref={card} aria-hidden="true">
    <strong>{hint.title}</strong>
    {hint.description&&<div>{hint.description}</div>}
    <div>{hint.details.join(' · ')}</div>
    <div>{spineAction}</div>
  </div>,document.body)
}

function ShelfSpace({children,onAdd,label,empty}:{children:React.ReactNode;onAdd:()=>void;label:string;empty:boolean}){
  const ref=useRef<HTMLDivElement>(null),[overflow,setOverflow]=useState(false)
  useEffect(()=>{const el=ref.current!;const check=()=>setOverflow(el.scrollWidth>el.clientWidth+1)
    const ro=new ResizeObserver(check);ro.observe(el);for(const child of el.children)ro.observe(child);check();return ()=>ro.disconnect()},[children])
  const addLabel=`Добавить запись на полку „${label}“`
  return <><div className="shelf-space" ref={ref} onKeyDown={e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    const spines=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > .shelf-slot > .shelf-book'))
    const current=spines.indexOf(e.target as HTMLButtonElement)
    if(current<0)return
    e.preventDefault()
    spines[current+(e.key==='ArrowLeft'?-1:1)]?.focus()
  }}>{children}<button className="place-new" data-empty={empty} onClick={onAdd} title={addLabel} aria-label={addLabel}>＋</button></div>
  {overflow&&<small className="shelf-overflow" title="Прокрутите ряд, измените толщину или добавьте полку.">Полка заполнена <span aria-hidden="true">↔</span><span className="sr-only"> Прокрутите ряд, измените толщину или добавьте полку.</span></small>}</>
}
export function CollectionRoom({groupId,setGroupId,removeBook,data,refresh,open,busy,onLink,linkLabel,onTrash,active,onError}:{groupId:string;setGroupId:(id:string)=>void;removeBook:(item:Item)=>void;data:Catalog;refresh:()=>Promise<Catalog>;open:(book:string,page?:string,fresh?:boolean)=>Promise<void>;busy:boolean;onLink:()=>void;linkLabel:string;onTrash:()=>void;active:boolean;onError:(message:string)=>void}){
  const trashCount=data.trash.length+(data.discarded?.length??0)
  const [dialog,setDialog]=useState<DialogState|null>(null),[menuState,setMenu]=useState<{subject:Subject;anchor:DialogAnchor}|null>(null)
  const menu=menuState?.subject
  const [query,setQuery]=useState(''),[hints,setHints]=useState(false)
  const searchInput=useRef<HTMLInputElement>(null)
  const searchDismiss=useRef<number>(undefined)
  const [drag,setDrag]=useState<Subject|null>(null),[target,setTarget]=useState<Target|null>(null)
  const collection=data.books.find(b=>b.id===groupId&&b.place.appearance?.form==='volumes')
  const [undo,setUndo]=useState<{subject:Subject;before:Item['place'];etag:string}|null>(null)
  const [point,setPoint]=useState({x:0,y:0})
  const spineHints=useRef<SpineHints>(null)
  const lastShelf=useRef<string|null>(null)
  const gesture=useRef<{subject:Subject;x:number;y:number;pointer:number;active:boolean}|null>(null)
  const suppressClick=useRef(false)
  const [opening,setOpening]=useState(''),reduced=useReducedMotion(),lock=useRef(false)
  const gallery=useRef<HTMLDivElement>(null)
  const backdrop=useRef<HTMLDivElement>(null)
  const [resizing,setResizing]=useState(false)
  const ribbon=useRef<HTMLElement>(null)
  const [showRibbon,setShowRibbon]=useState(false),[currentCase,setCurrentCase]=useState('')
  const booksByShelf=useMemo(()=>new Map(data.shelves.map(s=>[s.id,ordered(data.books,s.id)])),[data.books,data.shelves])
  const stats=useMemo(()=>{const map=new Map<string,{words:number;pages:number}>()
    for(const p of data.pages){if(!p.grimoireId)continue;const v=map.get(p.grimoireId)??{words:0,pages:0};v.words+=p.words??0;v.pages++;map.set(p.grimoireId,v)}return map},[data.pages])
  const rankedCases=ordered(data.cases,null)
  const shelvesInOrder=rankedCases.flatMap(c=>ordered(data.shelves,c.id))
  const createIds=useRef<string[]>([])
  useLayoutEffect(()=>{
    const wall=gallery.current,scenery=backdrop.current
    if(!wall||!scenery)return
    const cabinets=Array.from(wall.querySelectorAll<HTMLElement>(':scope > .bookcase'))
    let width=wall.clientWidth, timer:number|undefined
    const layout=()=>{
      if(!wall.clientWidth)return
      if(width!==wall.clientWidth){
        width=wall.clientWidth;setResizing(true);clearTimeout(timer)
        timer=window.setTimeout(()=>setResizing(false),200)
      }
      const contentHeight=arrangeGallery(wall,scenery,cabinets)
      setShowRibbon(!!cabinets.length&&contentHeight>wall.clientHeight+(ribbon.current?.offsetHeight??0)+1)
    }
    layout()
    // Refresh row offsets before the first animation frame can use the old
    // translations on the newly wrapped flex rows.
    window.addEventListener('resize',layout)
    const observer=new ResizeObserver(layout)
    observer.observe(wall)
    for(const cabinet of cabinets)observer.observe(cabinet)
    return ()=>{
      window.removeEventListener('resize',layout)
      observer.disconnect();clearTimeout(timer);setResizing(false)
    }
  },[data.cases,collection])
  useEffect(()=>{
    const wall=gallery.current
    if(!wall||!showRibbon)return
    const visible=new Map<Element,number>()
    const observer=new IntersectionObserver(entries=>{
      for(const item of entries)visible.set(item.target,item.intersectionRatio)
      const first=[...visible].sort((a,b)=>b[1]-a[1])[0]
      if(first?.[1])setCurrentCase((first[0] as HTMLElement).dataset.case??'')
    },{root:wall,threshold:[0,.1,.25,.5,.75,.95,1]})
    for(const cabinet of wall.querySelectorAll(':scope > .bookcase'))observer.observe(cabinet)
    return ()=>observer.disconnect()
  },[showRibbon,data.cases,collection])
  function add(kind:Kind,parent:string|null,volume=false){createIds.current=Array.from({length:4},()=>crypto.randomUUID());setMenu(null);setDialog({kind,parent,volume})}
  function action(s:Subject,mode?:DialogState['mode']){setMenu(null);setDialog({...s,parent:s.item.place.parent,mode})}
  function finish(){gesture.current=null;setDrag(null);setTarget(null)}
  useEffect(()=>{
    const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'&&gesture.current){e.preventDefault();e.stopImmediatePropagation();suppressClick.current=true;finish()}}
    window.addEventListener('keydown',cancel,true);return ()=>window.removeEventListener('keydown',cancel,true)
  },[])
  useEffect(()=>()=>clearTimeout(searchDismiss.current),[])
  useEffect(()=>{
    if(!undo)return
    // The notice leaves on its own; the move itself stays done.
    const hide=window.setTimeout(()=>setUndo(null),6000)
    return ()=>clearTimeout(hide)
  },[undo])
  function rank(kind:Kind,parent:string|null,id:string|undefined,before:string){
    const siblings=ordered(data[group[kind]],parent).filter(i=>i.id!==id)
    const index=before?siblings.findIndex(i=>i.id===before):siblings.length
    if(index<0)throw Error('Положение изменилось. Повторите перенос.')
    return between(siblings[index-1]?.place.order,siblings[index]?.place.order)
  }
  async function move(subject:Subject,t:Target){
    if(t.before===subject.item.id || lock.current)return
    const siblings=ordered(data[group[subject.kind]],subject.item.place.parent)
    const next=siblings[siblings.findIndex(i=>i.id===subject.item.id)+1]?.id??''
    if(t.parent===subject.item.place.parent && t.before===next)return
    lock.current=true;onError('')
    try{const {kind,item}=subject
      const saved=await library<Item>('furniture',{kind,id:item.id,etag:item.etag,title:item.title,place:{...item.place,parent:t.parent,order:rank(kind,t.parent,item.id,t.before)}})
      setUndo({subject,before:item.place,etag:saved.etag})
      await refresh()
    }catch(e){onError(String(e));await refresh().catch(()=>{})}finally{lock.current=false}
  }
  function destination(kind:Kind,x:number,y:number):Target|null{
    const hit=document.elementFromPoint(x,y)
    const zone=hit?.closest<HTMLElement>('[data-zone="'+kind+'"]')
    if(!zone)return kind==='case'&&hit?.closest('.case-gallery')?{parent:null,before:''}:null
    const parent=zone.dataset.parent||null
    const id=zone.dataset.before
    if(!id)return {parent,before:''}
    const rect=zone.getBoundingClientRect()
    const second=kind==='shelf'?y>rect.top+rect.height/2:x>rect.left+rect.width/2
    return {parent,before:second?(zone.dataset.next??''):id}
  }
  function zone(kind:Kind,parent:string|null,before='',next=''){
    return {'data-zone':kind,'data-parent':parent??'','data-before':before,'data-next':next}
  }
  function dragHandle(subject:Subject){
    return {
      onPointerDown:(e:ReactPointerEvent<HTMLElement>)=>{
        if(e.button!==0||!e.isPrimary||lock.current)return
        suppressClick.current=false
        if(e.pointerType==='touch' && subject.kind==='book')return
        gesture.current={subject:{...subject,spineWidth:e.currentTarget.getBoundingClientRect().width},x:e.clientX,y:e.clientY,pointer:e.pointerId,active:false}
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove:(e:ReactPointerEvent<HTMLElement>)=>{
        const g=gesture.current
        if(!g||g.pointer!==e.pointerId)return
        if(!g.active){
          if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<7)return
          g.active=true;suppressClick.current=true;setDrag(g.subject)
        }
        const hit=document.elementFromPoint(e.clientX,e.clientY)
        const row=hit?.closest('.shelf-space'),gallery=hit?.closest('.case-gallery')
        if(row){const r=row.getBoundingClientRect();if(e.clientX>r.right-24)row.scrollLeft+=16;else if(e.clientX<r.left+24)row.scrollLeft-=16}
        if(gallery){const r=gallery.getBoundingClientRect();if(e.clientY>r.bottom-30)gallery.scrollTop+=22;else if(e.clientY<r.top+30)gallery.scrollTop-=22}
        setPoint({x:e.clientX,y:e.clientY})
        setTarget(destination(g.subject.kind,e.clientX,e.clientY))
      },
      onPointerUp:(e:ReactPointerEvent<HTMLElement>)=>{
        const g=gesture.current
        if(!g||g.pointer!==e.pointerId)return
        const t=g.active&&destination(g.subject.kind,e.clientX,e.clientY)
        finish()
        if(t)void move(g.subject,t)
      },
      onLostPointerCapture:()=>{if(gesture.current)finish()},
      onPointerCancel:finish,
    }
  }
  async function revert(){
    if(!undo||lock.current)return
    lock.current=true;onError('')
    try{const {kind,item}=undo.subject
      await library('furniture',{kind,id:item.id,title:item.title,etag:undo.etag,place:undo.before})
      setUndo(null);await refresh()
    }catch(e){onError(String(e))}finally{lock.current=false}
  }
  async function commit(change:Change){
    if(!dialog)return
    const {kind,item,mode}=dialog
    const place={...change.place}
    if(!item || mode==='move')place.order=rank(kind,place.parent,item?.id,change.before??'')
    const saved=await library<Item>('furniture',{kind,id:item?.id,createId:item?undefined:createIds.current[0],etag:item?.etag,title:change.title,place,remove:change.remove})
    if(!item && kind==='case'){
      // The cabinet remains usable if a subsequent shelf write is interrupted.
      for(const [index,order] of ['5','b'].entries()){
        await library('furniture',{kind:'shelf',createId:createIds.current[index+1],title:'',place:{parent:saved.id,order}})
      }
    }
    if(!item && kind==='book' && change.place.appearance?.form==='volumes'){
      await library('furniture',{kind:'book',createId:createIds.current[1],title:'Том I',place:{
        parent:saved.id,order:'8',volumeNumber:1,appearance:{...change.place.appearance,form:'volume'}
      }})
    }
    const current=await refresh()
    if(!saved)return
    if(item && mode==='move'){
      setUndo({subject:{kind,item},before:item.place,etag:saved.etag})
    }
    if(change.open && saved.place.appearance?.form==='volumes'){setGroupId(saved.id);return}
    if(change.open){
      const page=current.pages.find(p=>p.grimoireId===saved.id)??await library<Meta>('newPage',{book:saved.id,title:saved.title});await open(saved.id,page.id,true)
    }
  }
  async function select(id:string,page?:string){
    if(lock.current)return;lock.current=true;setOpening(id);onError('')
    try{const selected=data.books.find(i=>i.id===id)
      const shelfBook=selected?.place.appearance?.form==='volume'?data.books.find(b=>b.id===selected.place.parent):selected
      const shelf=shelvesInOrder.find(s=>s.id===shelfBook?.place.parent)
      if(shelf)lastShelf.current=shelf.id
      if(selected?.place.appearance?.form==='volumes'){setGroupId(id);return}
      if(selected?.place.appearance?.form==='volume')setGroupId(selected.place.parent??'')
      else setGroupId('')
      if(!reduced)await new Promise(r=>setTimeout(r,140));await open(id,page)}
    catch(e){onError(String(e))}finally{lock.current=false;setOpening('');setQuery('')}
  }
  const label=(s:Subject)=>s.kind==='shelf'?shelfLabel(s.item,data.shelves):s.item.title
  function contextMenu(subject:Subject,e:ReactMouseEvent<HTMLElement>){
    e.preventDefault()
    const trigger=e.currentTarget.querySelector<HTMLElement>('.item-more')??e.currentTarget
    const point=e.clientX||e.clientY?{x:e.clientX,y:e.clientY}:undefined
    setMenu({subject,anchor:{trigger,point}})
  }
  const more=(s:Subject)=><button className="item-more" aria-label={'Действия: '+label(s)} title={'Действия: '+label(s)} onClick={e=>setMenu({subject:s,anchor:{trigger:e.currentTarget}})}>⋯</button>
  const bookMenu=menu?.kind==='book'?menu.item.place.appearance?.form:undefined
  const q=query.trim()
  const highlight=new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`,'iu')
  const searchOpen=hints&&active&&(!!q||!!data.books.length)
  const matches=useMemo(()=>{
    if(!searchOpen)return []
    const byBook=new Map<string,Meta[]>()
    for(const page of data.pages){
      if(!page.grimoireId)continue
      const group=byBook.get(page.grimoireId)??[]
      group.push(page);byBook.set(page.grimoireId,group)
    }
    return data.books.flatMap(b=>{
      const pages=byBook.get(b.id)??[]
      const path=locationOf(data,b)
      const rows=[{book:b.id,id:b.id,title:b.title,detail:path}]
      if(q)for(const p of pages){
        if(pages.length===1&&p.title===b.title)continue
        rows.push({book:b.id,id:p.id,title:p.title,detail:b.title+' · '+path})
      }
      return rows.filter(p=>!q||highlight.test(p.title))
    })
  },[searchOpen,data,q])
  let recent:Meta|undefined
  if(searchOpen&&!q)try{
    const id=localStorage.getItem('realm.lastPage')
    recent=data.pages.find(p=>p.id===id&&data.books.some(b=>b.id===p.grimoireId))
  }catch{/* Optional shortcut */}
  const [forgotten,setForgotten]=useState('')
  function searchKeys(e:React.KeyboardEvent<HTMLDivElement>){
    if(e.nativeEvent.isComposing)return
    if(!searchOpen){if(e.key==='ArrowDown')setHints(true);return}
    const rows=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.search-results button[data-result]'))
    if(!rows.length)return
    const current=rows.indexOf(e.target as HTMLButtonElement)
    if(e.key==='Enter'&&e.target===searchInput.current){e.preventDefault();rows[0].click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const next=current+(e.key==='ArrowDown'?1:-1)
      if(next===-1)searchInput.current?.focus()
      else rows[next<0?rows.length-1:next%rows.length].focus()
    }
  }
  // Escape repeats «← К шкафам» in a collection; in the hall it only closes the search hints.
  useEscape('library',()=>{
    if(!active)return
    if(collection){setGroupId('');return true}
    if(!searchOpen)return
    if(document.activeElement?.closest('.search-results'))searchInput.current?.focus()
    setHints(false);return true
  },escapeLayers.view)
  const stranded=data.books.filter(b=>b.place.appearance?.form!=='volume'&&!data.shelves.some(s=>s.id===b.place.parent && data.cases.some(c=>c.id===s.place.parent)))
  return <section className="collection-room">
    {!collection&&<nav className="collection-tools" aria-label="Управление библиотекой">
      <div className="library-search" onKeyDown={searchKeys} onFocus={()=>clearTimeout(searchDismiss.current)} onBlur={e=>{
        if(e.currentTarget.contains(e.relatedTarget))return
        clearTimeout(searchDismiss.current)
        searchDismiss.current=window.setTimeout(()=>setHints(false),120)
      }}>
        <label><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="8" r="5.5"/><path d="m12 12 5.5 5.5"/></svg><input type="text" inputMode="search" onClick={()=>setHints(true)} ref={searchInput} aria-label="Поиск по библиотеке" aria-expanded={searchOpen} placeholder="Поиск и список книг" value={query} onFocus={()=>setHints(true)} onChange={e=>{setQuery(e.target.value);setHints(true)}}/></label>
        {query&&<button className="clear-query" aria-label="Очистить поиск" onClick={()=>{setQuery('');searchInput.current?.focus()}}>×</button>}
        <p className="sr-only" role="status">{searchOpen?(matches.length?`Найдено: ${matches.length}`:'Совпадений нет'):''}</p>
        {searchOpen&&<div className="search-results">
          {recent&&recent.id!==forgotten&&<div className="resume-row">
            <button data-result onClick={()=>{setHints(false);void select(recent!.grimoireId!,recent!.id)}}><span>Продолжить · {recent.title}</span></button>
            <button aria-label="Убрать из недавних" onClick={()=>{setForgotten(recent!.id);try{localStorage.removeItem('realm.lastPage')}catch{};searchInput.current?.focus()}}>×</button>
          </div>}
          {!q&&<h4>Все книги</h4>}
          {matches.length?matches.map(p=><button data-result key={p.id} onClick={()=>{setHints(false);void select(p.book,p.id===p.book?undefined:p.id)}}>
          <span>{q?p.title.split(highlight).map((part,index)=>index%2?<mark key={index}>{part}</mark>:part):p.title}<small>{p.detail}</small></span><small>{p.id===p.book?'Книга':'Страница'}</small>
        </button>):<p aria-hidden="true">Совпадений нет</p>}</div>}
      </div>
      <button onClick={()=>add('case',null)}>＋ Шкаф</button><button className="primary" disabled={!shelvesInOrder.length||busy} onClick={()=>{
        const shelf=shelvesInOrder.find(s=>s.id===lastShelf.current)??shelvesInOrder[0]
        if(shelf)add('book',shelf.id)
      }} aria-label="＋ Запись">{shelvesInOrder.length&&!data.books.length?'＋ Первая запись':'＋ Запись'}</button>
      <button className="link-indicator" title={linkLabel} aria-label="Астральная связь" onClick={onLink}>⇅ <span>{linkLabel}</span><small>Синхр.</small></button>
      <button className="library-trash" onClick={onTrash} aria-label={trashCount?`Корзина: ${trashCount} объектов`:'Корзина пуста'}>
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.25"><path d="M2.5 4h11M6 4V2h4v2M4 4l.75 10h6.5L12 4M7 6.5v5m2-5v5"/></svg>
        <span aria-hidden="true">{trashCount}</span>
      </button>
    </nav>}
    {undo&&<div className="move-notice" role="status">Перемещено · {label(undo.subject)} <button onClick={()=>void revert()}>Отменить</button></div>}
    {collection&&<><header className="collection-tools"><button onClick={()=>setGroupId('')}>← К шкафам</button><h3>{collection.title}</h3><button onClick={()=>add('book',collection.id,true)}>＋ Том</button>{more({kind:'book',item:collection})}</header>
      <div className="volume-room">{collection.place.appearance?.description&&<p>{collection.place.appearance.description}</p>}<div className="volume-grid">{ordered(data.books,collection.id).map(v=><article key={v.id} style={{borderColor:collection.place.appearance?.trim}}>
        <button className="volume-cover" data-id={v.id} onClick={()=>void select(v.id)} onContextMenu={e=>contextMenu({kind:'book',item:v},e)}><Binding a={v.place.appearance??defaults} collection={collection.place.appearance} title={v.title} cover/><small>Том {v.place.volumeNumber}</small><strong>{v.title}</strong></button>{more({kind:'book',item:v})}</article>)}</div></div></>}
    {!collection&&!rankedCases.length&&<div className="empty-room"><div><Crest/><h3>Ваш первый книжный шкаф</h3><p>Дайте ему имя, затем поставьте на полку первую запись.</p>{!('__TAURI_INTERNALS__' in window)&&<p className="local-note">Книги хранятся в этом браузере. Очистка данных сайта удалит местную копию.</p>}<button className="primary" onClick={()=>add('case',null)}>Создать шкаф</button></div></div>}
    {!collection&&showRibbon&&<nav className="case-ribbon" aria-label="Шкафы" ref={ribbon}>{rankedCases.map(c=><button key={c.id} aria-label={'Шкаф '+c.title} title={c.title} aria-current={currentCase===c.id?'location':undefined} onClick={()=>{
      gallery.current?.querySelector(`[data-case="${CSS.escape(c.id)}"]`)?.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
    }}>{c.title}</button>)}</nav>}
    {!collection&&<div className="case-gallery" ref={gallery}>
      <div className="gallery-architecture" aria-hidden="true" ref={backdrop}>
        {rankedCases.map(c=><div className="gallery-bay" key={c.id}/>)}
      </div>
      {rankedCases.map((c,ci)=>{
      const shelves=ordered(data.shelves,c.id)
      return <section key={c.id} className="bookcase" aria-labelledby={'library-case-'+c.id} data-case={c.id} data-size={c.place.size??'regular'} data-theme={c.place.theme} data-target={drag?.kind==='case'&&target?.before===c.id} data-end-target={drag?.kind==='case'&&target?.before===''&&ci===rankedCases.length-1} {...zone('case',null,c.id,rankedCases[ci+1]?.id??'')}>
        <header className="case-crown" onContextMenu={e=>contextMenu({kind:'case',item:c},e)}><button aria-label={`Переместить шкаф „${c.title}“`} className="drag-grip" tabIndex={-1} {...dragHandle({kind:'case',item:c})} onClick={e=>{if(!e.detail||!suppressClick.current)action({kind:'case',item:c},'move')}}>⠿</button><Crest/><h3 id={'library-case-'+c.id}>{c.title}</h3>{more({kind:'case',item:c})}</header>
        <div className="cabinet-interior" data-end-target={drag?.kind==='shelf'&&target?.parent===c.id&&target.before===''} {...zone('shelf',c.id)}>
        {shelves.map((s,si)=>{const books=booksByShelf.get(s.id)??[], name=shelfLabel(s,data.shelves)
          const subject:Subject={kind:'shelf',item:s}
          return <section key={s.id} className="wood-shelf" aria-labelledby={'library-shelf-'+s.id} data-target={drag?.kind==='shelf'&&target?.before===s.id} {...zone('shelf',c.id,s.id,shelves[si+1]?.id??'')}>
            <h4 className="sr-only" id={'library-shelf-'+s.id}>{name}</h4>
            <div className="shelf-drop" {...zone('book',s.id)} data-target={drag?.kind==='book'&&target?.parent===s.id}>
            <ShelfSpace label={name} empty={!books.length} onAdd={()=>add('book',s.id)}>{books.map((b,bi)=>{
              const a=b.place.appearance??defaults, stat=stats.get(b.id)??{words:0,pages:0}
              const here=target?.parent===s.id&&target.before===b.id&&drag?.kind==='book'
              const volumes=a.form==='volumes'?ordered(data.books,b.id):[]
              const form=a.form==='volumes'?`${forms[a.form]} · ${volumes.length} томов`:forms[a.form]
              const totals=a.form==='volumes'?volumes.reduce((total,v)=>{
                const volume=stats.get(v.id)
                return {pages:total.pages+(volume?.pages??0),words:total.words+(volume?.words??0)}
              },stat):stat
              const details=[form,'Страниц: '+totals.pages,'Слов: '+totals.words]
              const hint=(anchor:HTMLButtonElement)=>({anchor,title:b.title,description:a.description,details})
              return <motion.div className="shelf-slot" key={b.id} layout={reduced||resizing?false:'position'} transition={{duration:reduced?0:.16}} animate={{paddingLeft:here?(drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0)):0}} {...zone('book',s.id,b.id,books[bi+1]?.id??'')}>
                <motion.button className="shelf-book" data-id={b.id} aria-label={b.title} aria-description={[...details,a.description,spineAction].filter(Boolean).join('. ')}
                  onPointerEnter={e=>{if(e.pointerType!=='touch'){lastShelf.current=s.id;spineHints.current?.pointer(hint(e.currentTarget))}}}
                  onPointerLeave={()=>spineHints.current?.pointer(null)}
                  onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))spineHints.current?.focus(hint(e.currentTarget))}}
                  onBlur={()=>spineHints.current?.focus(null)}
                  animate={{width:volumes.length?volumes.reduce((w,v)=>w+width(v.place.appearance??a,stats.get(v.id)?.words??0)+2,0):width(a,stat.words),y:opening===b.id&&!reduced?-6:0,scale:opening===b.id&&!reduced?1.045:1,opacity:drag?.item.id===b.id ? 0.45 : 1}} transition={{duration:reduced?0:.14}}
                  {...dragHandle({kind:'book',item:b})}
                  onContextMenu={e=>contextMenu({kind:'book',item:b},e)}
                  onClick={e=>{if(!e.detail||!suppressClick.current)void select(b.id)}}>{volumes.length?volumes.map(v=><Binding key={v.id} a={v.place.appearance??a} collection={a} title={v.place.volumeNumber+' · '+v.title} words={stats.get(v.id)?.words}/>):<Binding a={a} title={b.title} words={stat.words}/>}</motion.button>
                {more({kind:'book',item:b})}
              </motion.div>})}
              {drag?.kind==='book'&&target?.parent===s.id&&!target.before&&<span className="drop-end" style={{width:(drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0))}}/>}
            </ShelfSpace></div>
            <div className="shelf-board" data-unnamed={s.title?undefined:''} onContextMenu={e=>contextMenu(subject,e)}>
              <button aria-label={`Переместить полку „${name}“`} className="drag-grip" tabIndex={-1} {...dragHandle(subject)} onClick={e=>{if(!e.detail||!suppressClick.current)action(subject,'move')}}>⠿</button>
              {s.title&&<span title={s.title}>{s.title}</span>}
              <button className="shelf-name" title={s.title||'Добавить название'} aria-label={`Название полки „${name}“`} onClick={()=>action(subject)}/>
              {more(subject)}
            </div>
          </section>})}
          {!shelves.length&&<button className="bare-shelf" onClick={()=>add('shelf',c.id)}>＋ Добавить полку</button>}
        </div><div className="case-foot"/></section>})}</div>}
    {!!stranded.length&&<aside><h3>Книги без доступной полки</h3>{stranded.map(b=><button key={b.id} onClick={()=>action({kind:'book',item:b},'move')}>{b.title} · Переместить</button>)}</aside>}
    <SpineCard ref={spineHints} hidden={!active||!!(collection||drag||menu||dialog||opening)}/>
    {drag&&createPortal(<div className="drag-ghost" data-invalid={target?undefined:''} aria-hidden="true" style={{left:point.x+10,top:point.y-30}}>{drag.kind==='book'?(drag.item.place.appearance?.form==='volumes'?ordered(data.books,drag.item.id):[drag.item]).map(v=><Binding key={v.id} a={v.place.appearance??defaults} title={v.title} words={stats.get(v.id)?.words}/>):drag.item.title}</div>,document.body)}
    {menuState&&menu&&<LibraryDialog title={label(menu)} anchor={menuState.anchor} onClose={()=>setMenu(null)}><div className="object-menu">
      {menu.kind==='book'&&<button onClick={()=>{void select(menu.item.id);setMenu(null)}}>Открыть</button>}
      <div className="menu-group">
      {menu.kind!=='book'&&<button onClick={()=>add(menu.kind==='case'?'shelf':'book',menu.item.id)}>{menu.kind==='case'?'Добавить полку':'Добавить запись'}</button>}
      <button onClick={()=>action(menu)}>{menu.kind==='book'?(bookMenu==='volumes'?'Оформление собрания':bookMenu==='volume'?'Оформление тома':'Оформление книги'):menu.kind==='shelf'?(menu.item.title?'Изменить название':'Добавить название'):'Название и оформление'}</button>
      </div>
      <div className="menu-group"><button onClick={()=>action(menu,'move')}>Переместить</button></div>
      {menu.kind==='book'&&bookMenu!=='volumes'&&<div className="menu-group menu-danger">
        <button onClick={()=>{setMenu(null);setUndo(null);removeBook(menu.item)}}>Удалить книгу…</button>
      </div>}
      {menu.kind!=='book'&&<div className="menu-group menu-danger">
        {menu.kind==='shelf'&&menu.item.title&&<button onClick={()=>action(menu,'clearTitle')}>Удалить название</button>}
        <button onClick={()=>action(menu,'delete')}>Удалить</button>
      </div>}</div></LibraryDialog>}
    {dialog&&<ObjectDialog key={[dialog.kind,dialog.item?.id,dialog.mode].join('/')} manage={next=>{if(next.item)setDialog(next);else add(next.kind,next.parent)}} data={data} dialog={dialog} words={stats.get(dialog.item?.id??'')?.words??0} close={()=>setDialog(null)} commit={commit}/>}
  </section>
}

