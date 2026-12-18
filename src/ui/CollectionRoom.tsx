import {useEffect,useMemo,useRef,useState,type MouseEvent as ReactMouseEvent} from 'react'
import {createPortal} from 'react-dom'
import {motion} from 'motion/react'
import {useLibrary,problem} from './library'
import {desktop} from '../system/windows'
import {useGallery} from './useGallery'
import {ShelfSpace,SpineCard,spineAction,type SpineHints} from './ShelfSpace'
import {LibrarySearch} from './LibrarySearch'
import {bookLocation,type Catalog} from '../domain/catalog'
import {escapeLayers,useEscape} from '../navigation/useSpaces'
import {useReducedMotion} from '../effects/useReducedMotion'
import {defaults,ordered,width,type Item,type Kind} from '../domain/collection'
import {forms,shelfLabel,pageLabels} from './collectionLabels'
import {Binding,Crest} from './Binding'
import {ObjectMenu,ObjectDialog,type Submission,type DialogAnchor,type DialogState} from './LibraryDialog'
import {useCollectionDrag,zone,type Subject,type Target} from './useCollectionDrag'

export function CollectionRoom({groupId,setGroupId,removeBook,data,refresh,open,busy,onLink,linkLabel,onTrash,active,onError}:{groupId:string;setGroupId:(id:string)=>void;removeBook:(item:Item)=>void;data:Catalog;refresh:()=>Promise<Catalog>;open:(book:string,page?:string,fresh?:boolean)=>Promise<void>;busy:boolean;onLink:()=>void;linkLabel:string;onTrash:()=>void;active:boolean;onError:(message:string)=>void}){
  const library=useLibrary()
  const trashCount=data.trash.length+(data.discarded?.length??0)
  const [dialog,setDialog]=useState<DialogState|null>(null),[menuState,setMenu]=useState<{subject:Subject;anchor:DialogAnchor}|null>(null)
  const menu=menuState?.subject
  const collection=data.books.find(b=>b.id===groupId&&b.place.appearance?.form==='volumes')
  const [undo,setUndo]=useState<{subject:Subject;before:Item['place'];etag:string}|null>(null)
  const spineHints=useRef<SpineHints>(null)
  const lastShelf=useRef<string|null>(null)
  const [opening,setOpening]=useState(''),reduced=useReducedMotion(),lock=useRef(false)
  const {gallery,backdrop,resizing,ribbon,showRibbon,currentCase}=useGallery(data.cases,collection)
  const booksByShelf=useMemo(()=>new Map(data.shelves.map(s=>[s.id,ordered(data.books,s.id)])),[data.books,data.shelves])
  const stats=useMemo(()=>{const map=new Map<string,{words:number;pages:number}>()
    for(const p of data.pages){if(!p.grimoireId)continue;const v=map.get(p.grimoireId)??{words:0,pages:0};v.words+=p.words??0;v.pages++;map.set(p.grimoireId,v)}return map},[data.pages])
  const rankedCases=ordered(data.cases,null)
  const shelvesInOrder=rankedCases.flatMap(c=>ordered(data.shelves,c.id))
  const createIds=useRef<string[]>([])
  function add(kind:Kind,parent:string|null,volume=false){createIds.current=library.creationIds();setMenu(null);setDialog({kind,parent,volume})}
  function action(s:Subject,mode?:DialogState['mode']){setMenu(null);setDialog({...s,parent:s.item.place.parent,mode})}
  const {drag,target,point,dragHandle,suppressClick,holdingBook}=useCollectionDrag(gallery,active&&!collection,lock,(subject,target)=>{void move(subject,target).catch(e=>onError(problem(e)))})
  useEffect(()=>{
    if(!undo)return
    // The notice leaves on its own; the move itself stays done.
    const hide=window.setTimeout(()=>setUndo(null),6000)
    return ()=>clearTimeout(hide)
  },[undo])
  async function move(subject:Subject,t:Target){
    if(lock.current)return
    lock.current=true;onError('')
    try{
      const saved=await library.move(data,subject.kind,subject.item,t)
      if(!saved)return
      const {item}=subject
      setUndo({subject,before:item.place,etag:saved.etag})
      await refresh()
    }catch(e){await refresh().catch(()=>{});throw e}finally{lock.current=false}
  }
  async function revert(){
    if(!undo||lock.current)return
    lock.current=true;onError('')
    try{const {kind,item}=undo.subject
      await library.undoMove(kind,item,undo.before,undo.etag)
      setUndo(null);await refresh()
    }catch(e){onError(problem(e))}finally{lock.current=false}
  }
  async function commit(change:Submission){
    if(!dialog)return
    const {kind,item}=dialog
    if('move' in change){
      if(!item)throw Error('Выберите предмет')
      return move({kind,item},change.move)
    }
    const saved=await library.commit(data,kind,item,change,createIds.current)
    const current=await refresh()
    if(!saved)return
    if(change.open){
      const page=saved.place.appearance?.form==='volumes'?null:await library.firstPage(current,saved)
      await open(saved.id,page?.id,!!page)
    }
  }
  async function select(id:string,page?:string){
    if(lock.current)return;lock.current=true;setOpening(id);onError('')
    try{const selected=data.books.find(i=>i.id===id)
      if(!selected)return
      const {shelf}=bookLocation(data,selected)
      if(shelf)lastShelf.current=shelf.id
      if(!reduced)await new Promise(r=>setTimeout(r,140));await open(id,page)}
    catch(e){onError(problem(e))}finally{lock.current=false;setOpening('')}
  }
  const label=(s:Subject)=>s.kind==='shelf'?shelfLabel(s.item,data.shelves):s.item.title
  function contextMenu(subject:Subject,e:ReactMouseEvent<HTMLElement>){
    e.preventDefault()
    if(holdingBook())return
    const trigger=e.currentTarget.querySelector<HTMLElement>('.item-more')??e.currentTarget
    const point=e.clientX||e.clientY?{x:e.clientX,y:e.clientY}:undefined
    setMenu({subject,anchor:{trigger,point}})
  }
  const more=(s:Subject)=><button className="item-more" aria-label={'Действия: '+label(s)} title={'Действия: '+label(s)} onClick={e=>setMenu({subject:s,anchor:{trigger:e.currentTarget}})}>⋯</button>
  useEscape('library',()=>{
    if(active&&collection){setGroupId('');return true}
  },escapeLayers.view)
  const stranded=data.books.filter(b=>b.place.appearance?.form!=='volume'&&!bookLocation(data,b).cabinet)
  return <section className="collection-room">
    {!collection&&<nav className="collection-tools" aria-label="Управление библиотекой">
      <LibrarySearch data={data} active={active} select={select}/>
      {!!rankedCases.length&&<button onClick={()=>add('case',null)}>＋ Шкаф</button>}
      {!!shelvesInOrder.length&&<button className="primary" disabled={busy} onClick={()=>{
        const shelf=shelvesInOrder.find(s=>s.id===lastShelf.current)??shelvesInOrder[0]
        if(shelf)add('book',shelf.id)
      }}>＋ Книга</button>}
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
    {!collection&&!rankedCases.length&&<div className="empty-room"><div><Crest/><h3>Ваш первый книжный шкаф</h3><p>Дайте ему имя, затем поставьте на полку первую книгу.</p>{!desktop()&&<p className="local-note">Книги хранятся в этом браузере. Очистка данных сайта удалит местную копию.</p>}<button className="primary" onClick={()=>add('case',null)}>Создать шкаф</button></div></div>}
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
              const details=[form,pageLabels(b).count+': '+totals.pages,'Слов: '+totals.words]
              const hint=(anchor:HTMLButtonElement)=>({anchor,title:b.title,description:a.description,details})
              return <motion.div className="shelf-slot" key={b.id} layout={reduced||resizing?false:'position'} transition={{duration:reduced?0:.16}} animate={{paddingLeft:here?(drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0)):0}} {...zone('book',s.id,b.id,books[bi+1]?.id??'')}>
                <motion.button className="shelf-book" data-id={b.id} aria-label={b.title} aria-description={[...details,a.description,spineAction,'На сенсорном экране удерживайте корешок и перетащите книгу.'].filter(Boolean).join('. ')}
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
    {drag&&createPortal(<div className="drag-ghost" data-invalid={target===null?'':undefined} data-touch={drag.touchBook} aria-hidden="true" style={drag.touchBook?{left:point.x,top:point.y}:{left:point.x+10,top:point.y-30}}>{drag.kind==='book'?(drag.item.place.appearance?.form==='volumes'?ordered(data.books,drag.item.id):[drag.item]).map(v=><Binding key={v.id} a={v.place.appearance??defaults} title={v.title} words={stats.get(v.id)?.words}/>):drag.item.title}</div>,document.body)}
    {menuState&&<ObjectMenu subject={menuState.subject} anchor={menuState.anchor}
      label={label(menuState.subject)} close={()=>setMenu(null)}
      open={()=>{void select(menuState.subject.item.id);setMenu(null)}}
      addShelf={()=>add('shelf',menuState.subject.item.id)}
      edit={mode=>action(menuState.subject,mode)}
      discard={()=>{setMenu(null);setUndo(null);removeBook(menuState.subject.item)}}/>}
    {dialog&&<ObjectDialog key={[dialog.kind,dialog.item?.id,dialog.mode].join('/')} data={data} dialog={dialog} words={stats.get(dialog.item?.id??'')?.words??0} close={()=>setDialog(null)} commit={commit}/>}
  </section>
}

