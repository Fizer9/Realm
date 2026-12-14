import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {createPortal} from 'react-dom'
import {motion,useReducedMotion} from 'motion/react'
import {library,type Catalog,type Meta} from '../storage/client'
import {escapeLayers,useEscape} from '../navigation/useSpaces'
import {between,defaults,forms,ordered,shelfLabel,width,type Item,type Kind} from '../storage/collection'
import {Binding,Crest} from './Binding'
import {LibraryDialog,ObjectDialog,type Change,type DialogState} from './LibraryDialog'

type Subject={kind:Kind;item:Item;spineWidth?:number}
type Target={parent:string|null;before:string}
const group={case:'cases',shelf:'shelves',book:'books'} as const
function ShelfSpace({children,onAdd}:{children:React.ReactNode;onAdd:()=>void}){
  const ref=useRef<HTMLDivElement>(null),[overflow,setOverflow]=useState(false)
  useEffect(()=>{const el=ref.current!;const check=()=>setOverflow(el.scrollWidth>el.clientWidth+1)
    const ro=new ResizeObserver(check);ro.observe(el);for(const child of el.children)ro.observe(child);check();return ()=>ro.disconnect()},[children])
  return <><div className="shelf-space" ref={ref}>{children}<button className="place-new" onClick={onAdd} title="Добавить на полку" aria-label="Добавить на полку">＋</button></div>
  {overflow&&<small className="shelf-overflow">Полка заполнена. Прокрутите ряд, измените толщину или добавьте полку.</small>}</>
}
export function CollectionRoom({data,refresh,open,busy,onLink,linkLabel,onTrash,active}:{data:Catalog;refresh:()=>Promise<Catalog>;open:(book:string,page?:string)=>Promise<void>;busy:boolean;onLink:()=>void;linkLabel:string;onTrash:()=>void;active:boolean}){
  const [dialog,setDialog]=useState<DialogState|null>(null),[menu,setMenu]=useState<Subject|null>(null)
  const [query,setQuery]=useState(''),[hints,setHints]=useState(true),[error,setError]=useState('')
  const [drag,setDrag]=useState<Subject|null>(null),[target,setTarget]=useState<Target|null>(null)
  const [groupId,setGroupId]=useState('')
  const collection=data.books.find(b=>b.id===groupId&&b.place.appearance?.form==='volumes')
  const [undo,setUndo]=useState<{subject:Subject;before:Item['place'];etag:string}|null>(null)
  const [point,setPoint]=useState({x:0,y:0})
  const gesture=useRef<{subject:Subject;x:number;y:number;pointer:number;active:boolean}|null>(null)
  const suppressClick=useRef(false)
  const [opening,setOpening]=useState(''),reduced=useReducedMotion(),lock=useRef(false)
  const booksByShelf=useMemo(()=>new Map(data.shelves.map(s=>[s.id,ordered(data.books,s.id)])),[data.books,data.shelves])
  const stats=useMemo(()=>{const map=new Map<string,{words:number;pages:number}>()
    for(const p of data.pages){if(!p.grimoireId)continue;const v=map.get(p.grimoireId)??{words:0,pages:0};v.words+=p.words??0;v.pages++;map.set(p.grimoireId,v)}return map},[data.pages])
  const rankedCases=ordered(data.cases,null)
  const firstShelf=rankedCases.flatMap(c=>ordered(data.shelves,c.id))[0]
  const createIds=useRef<string[]>([])
  function add(kind:Kind,parent:string|null,volume=false){createIds.current=Array.from({length:4},()=>crypto.randomUUID());setMenu(null);setDialog({kind,parent,volume})}
  function action(s:Subject,mode?:DialogState['mode']){setMenu(null);setDialog({...s,parent:s.item.place.parent,mode})}
  function finish(){gesture.current=null;setDrag(null);setTarget(null)}
  useEffect(()=>{
    const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'&&gesture.current){e.preventDefault();e.stopImmediatePropagation();suppressClick.current=true;finish()}}
    window.addEventListener('keydown',cancel,true);return ()=>window.removeEventListener('keydown',cancel,true)
  },[])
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
    lock.current=true;setError('')
    try{const {kind,item}=subject
      const saved=await library<Item>('furniture',{kind,id:item.id,etag:item.etag,title:item.title,place:{...item.place,parent:t.parent,order:rank(kind,t.parent,item.id,t.before)}})
      setUndo({subject,before:item.place,etag:saved.etag})
      await refresh()
    }catch(e){setError(String(e));await refresh().catch(()=>{})}finally{lock.current=false}
  }
  function destination(kind:Kind,x:number,y:number):Target|null{
    const hit=document.elementFromPoint(x,y)
    const zone=hit?.closest<HTMLElement>('[data-zone="'+kind+'"]')
    if(!zone)return null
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
    lock.current=true
    try{const {kind,item}=undo.subject
      await library('furniture',{kind,id:item.id,title:item.title,etag:undo.etag,place:undo.before})
      setUndo(null);await refresh()
    }catch(e){setError(String(e))}finally{lock.current=false}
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
      const page=current.pages.find(p=>p.grimoireId===saved.id)??await library<Meta>('newPage',{book:saved.id,title:saved.title});await open(saved.id,page.id)
    }
  }
  async function select(id:string,page?:string){
    if(lock.current)return;lock.current=true;setOpening(id);setError('')
    try{const selected=data.books.find(i=>i.id===id)
      if(selected?.place.appearance?.form==='volumes'){setGroupId(id);return}
      if(selected?.place.appearance?.form==='volume')setGroupId(selected.place.parent??'')
      else setGroupId('')
      if(!reduced)await new Promise(r=>setTimeout(r,140));await open(id,page)}
    catch(e){setError(String(e))}finally{lock.current=false;setOpening('');setQuery('')}
  }
  const label=(s:Subject)=>s.kind==='shelf'?shelfLabel(s.item,data.shelves):s.item.title
  const more=(s:Subject)=><button className="item-more" aria-label={'Действия: '+label(s)} title={'Действия: '+label(s)} onClick={()=>setMenu(s)}>⋯</button>
  const bookMenu=menu?.kind==='book'?menu.item.place.appearance?.form:undefined
  const q=query.trim().toLocaleLowerCase()
  const matches=q?[...data.books.map(b=>({id:b.id,book:b.id,title:b.title})),...data.pages.map(p=>({id:p.id,book:p.grimoireId!,title:p.title}))].filter(p=>p.title.toLocaleLowerCase().includes(q)):[]
  // Escape repeats «← К шкафам» in a collection; in the hall it only closes the search hints.
  useEscape('library',()=>{
    if(!active)return
    if(collection){setGroupId('');return true}
    if(!matches.length||!hints)return
    setHints(false);return true
  },escapeLayers.view)
  const stranded=data.books.filter(b=>b.place.appearance?.form!=='volume'&&!data.shelves.some(s=>s.id===b.place.parent && data.cases.some(c=>c.id===s.place.parent)))
  return <section className="collection-room">
    {!collection&&<nav className="collection-tools" aria-label="Управление библиотекой">
      <div className="library-search"><label><span aria-hidden="true">⌕</span><input aria-label="Поиск по библиотеке" placeholder="Найти в библиотеке…" value={query} onChange={e=>{setQuery(e.target.value);setHints(true)}}/></label>
      {q&&hints&&<div className="search-results">{matches.length?matches.map(p=><button key={p.id} onClick={()=>void select(p.book,p.id===p.book?undefined:p.id)}>{p.title}<small>{p.id===p.book?'Книга':'Страница'}</small></button>):<p>Совпадений нет</p>}</div>}</div>
      <button onClick={()=>add('case',null)}>＋ Шкаф</button><button className="primary" disabled={!firstShelf||busy} onClick={()=>add('book',firstShelf.id)}>＋ Запись</button>
      <button className="link-indicator" title={linkLabel} aria-label="Астральная связь" onClick={onLink}>✧ <span>{linkLabel}</span></button>
      {!!data.trash.length&&<button onClick={onTrash} aria-label="Корзина">↺</button>}
    </nav>}
    {error&&<p role="alert">{error}</p>}
    {undo&&<div className="move-notice" role="status">Перемещено · {label(undo.subject)} <button onClick={()=>void revert()}>Отменить</button></div>}
    {collection&&<><header className="collection-tools"><button onClick={()=>setGroupId('')}>← К шкафам</button><h3>{collection.title}</h3><button onClick={()=>add('book',collection.id,true)}>＋ Том</button>{more({kind:'book',item:collection})}</header>
      <div className="volume-room">{collection.place.appearance?.description&&<p>{collection.place.appearance.description}</p>}<div className="volume-grid">{ordered(data.books,collection.id).map(v=><article key={v.id} style={{borderColor:collection.place.appearance?.trim}}>
        <button className="volume-cover" onClick={()=>void select(v.id)} onContextMenu={e=>{e.preventDefault();setMenu({kind:'book',item:v})}}><Binding a={v.place.appearance??defaults} collection={collection.place.appearance} title={v.title} cover/><small>Том {v.place.volumeNumber}</small><strong>{v.title}</strong></button>{more({kind:'book',item:v})}</article>)}</div></div></>}
    {!collection&&!rankedCases.length&&<div className="empty-room"><Crest/><h3>Ваш первый книжный шкаф</h3><p>Дайте ему имя, затем поставьте на полку первую запись.</p><button className="primary" onClick={()=>add('case',null)}>Создать шкаф</button></div>}
    {!collection&&<div className="case-gallery">{rankedCases.map((c,ci)=>{
      const shelves=ordered(data.shelves,c.id)
      return <section key={c.id} className="bookcase" data-size={c.place.size??'regular'} data-theme={c.place.theme} data-target={drag?.kind==='case'&&target?.before===c.id} {...zone('case',null,c.id,rankedCases[ci+1]?.id??'')}>
        <header className="case-crown" onContextMenu={e=>{e.preventDefault();setMenu({kind:'case',item:c})}}><button aria-label={'Порядок шкафа '+c.title} className="drag-grip" {...dragHandle({kind:'case',item:c})} onClick={e=>{if(!e.detail||!suppressClick.current)action({kind:'case',item:c},'move')}}>⠿</button><Crest/><h3>{c.title}</h3>{more({kind:'case',item:c})}</header>
        <div className="cabinet-interior" {...zone('shelf',c.id)}>
        {shelves.map((s,si)=>{const books=booksByShelf.get(s.id)??[]
          return <section key={s.id} className="wood-shelf" data-target={drag?.kind==='shelf'&&target?.before===s.id} {...zone('shelf',c.id,s.id,shelves[si+1]?.id??'')}>
            <div className="shelf-drop" {...zone('book',s.id)} data-target={drag?.kind==='book'&&target?.parent===s.id}>
            <ShelfSpace onAdd={()=>add('book',s.id)}>{books.map((b,bi)=>{
              const a=b.place.appearance??defaults, stat=stats.get(b.id)??{words:0,pages:0}
              const hint=[b.title,a.description,forms[a.form],'Страниц: '+stat.pages,'Слов: '+stat.words].filter(Boolean).join('\n')
              const here=target?.parent===s.id&&target.before===b.id&&drag?.kind==='book'
              const volumes=a.form==='volumes'?ordered(data.books,b.id):[]
              return <motion.div className="shelf-slot" key={b.id} layout={reduced?false:'position'} transition={{duration:reduced?0:.16}} animate={{paddingLeft:here?(drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0)):0}} {...zone('book',s.id,b.id,books[bi+1]?.id??'')}>
                <motion.button className="shelf-book" data-id={b.id} title={hint} aria-label={b.title}
                  animate={{width:volumes.length?volumes.reduce((w,v)=>w+width(v.place.appearance??a,stats.get(v.id)?.words??0)+2,0):width(a,stat.words),y:opening===b.id?-14:0,rotate:opening===b.id?-4:0,opacity:drag?.item.id===b.id ? 0.45 : 1}} transition={{duration:reduced?0:.14}}
                  {...dragHandle({kind:'book',item:b})}
                  onContextMenu={e=>{e.preventDefault();setMenu({kind:'book',item:b})}}
                  onClick={e=>{if(!e.detail||!suppressClick.current)void select(b.id)}}>{volumes.length?volumes.map(v=><Binding key={v.id} a={v.place.appearance??a} collection={a} title={v.place.volumeNumber+' · '+v.title} words={stats.get(v.id)?.words}/>):<Binding a={a} title={b.title} words={stat.words}/>}</motion.button></motion.div>})}
              {drag?.kind==='book'&&target?.parent===s.id&&!target.before&&<span className="drop-end" style={{width:(drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0))}}/>}
            </ShelfSpace></div>
            <div className="shelf-board" onContextMenu={e=>{e.preventDefault();setMenu({kind:'shelf',item:s})}}><button aria-label={'Порядок: '+shelfLabel(s,data.shelves)} className="drag-grip" {...dragHandle({kind:'shelf',item:s})} onClick={e=>{if(!e.detail||!suppressClick.current)action({kind:'shelf',item:s},'move')}}>⠿</button>{s.title&&<span title={s.title}>{s.title}</span>}{more({kind:'shelf',item:s})}</div>
          </section>})}
          {!shelves.length&&<button className="bare-shelf" onClick={()=>add('shelf',c.id)}>＋ Добавить полку</button>}
        </div><div className="case-foot"/></section>})}</div>}
    {!!stranded.length&&<aside><h3>Книги без доступной полки</h3>{stranded.map(b=><button key={b.id} onClick={()=>action({kind:'book',item:b},'move')}>{b.title} · Переместить</button>)}</aside>}
    {drag&&createPortal(<div className="drag-ghost" style={{left:point.x+10,top:point.y-30}}>{drag.kind==='book'?(drag.item.place.appearance?.form==='volumes'?ordered(data.books,drag.item.id):[drag.item]).map(v=><Binding key={v.id} a={v.place.appearance??defaults} title={v.title} words={stats.get(v.id)?.words}/>):drag.item.title}</div>,document.body)}
    {menu&&<LibraryDialog title={label(menu)} onClose={()=>setMenu(null)}><div className="object-menu">
      {menu.kind==='book'&&<button onClick={()=>{void select(menu.item.id);setMenu(null)}}>Открыть</button>}
      {menu.kind!=='book'&&<button onClick={()=>add(menu.kind==='case'?'shelf':'book',menu.item.id)}>{menu.kind==='case'?'Добавить полку':'Добавить запись'}</button>}
      <button onClick={()=>action(menu)}>{menu.kind==='book'?(bookMenu==='volumes'?'Оформление собрания':bookMenu==='volume'?'Оформление тома':'Оформление книги'):menu.kind==='shelf'?(menu.item.title?'Изменить название':'Добавить название'):'Название и оформление'}</button>
      {menu.kind==='shelf'&&menu.item.title&&<button onClick={()=>action(menu,'clearTitle')}>Удалить название</button>}
      <button onClick={()=>action(menu,'move')}>Переместить</button>
      {menu.kind!=='book'&&<button onClick={()=>action(menu,'delete')}>Удалить</button>}</div></LibraryDialog>}
    {dialog&&<ObjectDialog key={[dialog.kind,dialog.item?.id,dialog.mode].join('/')} manage={next=>{if(next.item)setDialog(next);else add(next.kind,next.parent)}} data={data} dialog={dialog} words={stats.get(dialog.item?.id??'')?.words??0} close={()=>setDialog(null)} commit={commit}/>}
  </section>
}

