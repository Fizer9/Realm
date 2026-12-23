import {useEffect,useMemo,useRef,useState,type MouseEvent as ReactMouseEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {motion} from 'motion/react'
import {useLibrary,problem} from './library'
import {desktop} from '../system/windows'
import {useGallery} from './useGallery'
import {ShelfSpace,SpineCard,spineAction,type SpineHints} from './ShelfSpace'
import {LibrarySearch} from './LibrarySearch'
import {Icon} from './Icon'
import {bookLocation,type Catalog} from '../domain/catalog'
import {escapeLayers,useEscape} from '../navigation/useSpaces'
import {useReducedMotion} from '../system/useReducedMotion'
import {defaults,ordered,width,type Item,type Kind} from '../domain/collection'
import {BookSummary,bookSummary} from './BookSummary'
import {shelfLabel} from './collectionLabels'
import {BookBinding,Crest} from './Binding'
import {ObjectMenu,ObjectDialog,type Submission,type DialogAnchor,type DialogState} from './LibraryDialog'
import {useCollectionDrag,zone,type Subject,type Target} from './useCollectionDrag'

export function CollectionRoom({groupId,setGroupId,removeBook,data,refresh,open,onLink,linkLabel,onTrash,active,onError}:{groupId:string;setGroupId:(id:string)=>void;removeBook:(item:Item)=>void;data:Catalog;refresh:()=>Promise<Catalog>;open:(book:string,page?:string,fresh?:boolean)=>Promise<void>;onLink:()=>void;linkLabel:string;onTrash:()=>void;active:boolean;onError:(message:string)=>void}){
  const library=useLibrary()
  const [dialog,setDialog]=useState<DialogState|null>(null),[menuState,setMenu]=useState<{subject:Subject;anchor:DialogAnchor}|null>(null)
  const menu=menuState?.subject
  const collection=data.books.find(b=>b.id===groupId&&b.place.appearance?.form==='volumes')
  const [undo,setUndo]=useState<{subject:Subject;before:Item['place'];etag:string}|null>(null)
  const spineHints=useRef<SpineHints>(null)
  const [opening,setOpening]=useState(''),reduced=useReducedMotion(),lock=useRef(false)
  const {gallery,backdrop,resizing}=useGallery(data.cases,collection)
  const booksByShelf=useMemo(()=>new Map(data.shelves.map(s=>[s.id,ordered(data.books,s.id)])),[data.books,data.shelves])
  const stats=useMemo(()=>{const map=new Map<string,{words:number;pages:number}>()
    for(const p of data.pages){if(!p.grimoireId)continue;const v=map.get(p.grimoireId)??{words:0,pages:0};v.words+=p.words??0;v.pages++;map.set(p.grimoireId,v)}return map},[data.pages])
  const rankedCases=ordered(data.cases,null)
  const createIds=useRef<string[]>([])
  function add(kind:Kind,parent:string|null,volume=false){createIds.current=library.creationIds();setMenu(null);setDialog({kind,parent,volume})}
  function action(s:Subject,mode?:DialogState['mode']){setMenu(null);setDialog({...s,parent:s.item.place.parent,mode})}
  const {drag,target,point,dragHandle,suppressClick,holdingBook}=useCollectionDrag(gallery,active&&!collection,lock,(subject,target)=>{void move(subject,target).catch(e=>onError(problem(e)))},contextMenu)
  const insertWidth=drag?.kind==='book'?drag.spineWidth??width(drag.item.place.appearance??defaults,stats.get(drag.item.id)?.words??0):0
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
    try{
      if(!data.books.some(i=>i.id===id))return
      if(!reduced)await new Promise(r=>setTimeout(r,140))
      await open(id,page)
    }
    catch(e){onError(problem(e))}finally{lock.current=false;setOpening('')}
  }
  const label=(s:Subject)=>s.kind==='shelf'?shelfLabel(s.item,data.shelves):s.item.title
  function contextMenu(subject:Subject,e:ReactMouseEvent<HTMLElement>|ReactKeyboardEvent<HTMLElement>){
    e.preventDefault()
    if(holdingBook())return
    const trigger=e.currentTarget.querySelector<HTMLElement>('.item-more')??e.currentTarget
    const point='clientX' in e&&(e.clientX||e.clientY)?{x:e.clientX,y:e.clientY}:undefined
    setMenu({subject,anchor:{trigger,point}})
  }
  const more=(s:Subject)=><button className="item-more" aria-label={'Действия: '+label(s)} title={'Действия: '+label(s)} onClick={e=>setMenu({subject:s,anchor:{trigger:e.currentTarget}})}>⋯</button>
  useEscape('library',()=>{
    if(active&&collection){setGroupId('');return true}
  },escapeLayers.view)
  const stranded=data.books.filter(b=>b.place.appearance?.form!=='volume'&&!bookLocation(data,b).cabinet)
  return <section className="collection-room">
    {!collection&&<nav onFocus={()=>spineHints.current?.pointer(null)} className="collection-tools" aria-label="Управление библиотекой">
      <LibrarySearch data={data} active={active} select={select}/>
      <button className="link-indicator" title={linkLabel} aria-label="Астральная связь" onClick={onLink}><Icon name="sync"/></button>
      <button className="library-trash" onClick={onTrash} aria-label="Корзина" title="Корзина">
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.25"><path d="M2.5 4h11M6 4V2h4v2M4 4l.75 10h6.5L12 4M7 6.5v5m2-5v5"/></svg>
      </button>
    </nav>}
    {undo&&<div className="move-notice" role="status">Перемещено · {label(undo.subject)} <button onClick={()=>void revert()}>Отменить</button></div>}
    {collection&&<><header className="collection-tools"><button onClick={()=>setGroupId('')}>← К шкафам</button><h3>{collection.title}</h3><button onClick={()=>add('book',collection.id,true)}>＋ Том</button>{more({kind:'book',item:collection})}</header>
      <div className="volume-room">{collection.place.appearance?.description&&<p>{collection.place.appearance.description}</p>}<div className="volume-grid">{ordered(data.books,collection.id).map(v=><article key={v.id} style={{borderColor:collection.place.appearance?.trim}}>
        <button className="volume-cover" data-opening={opening===v.id} data-id={v.id} onClick={()=>void select(v.id)} onContextMenu={e=>contextMenu({kind:'book',item:v},e)}><BookBinding book={v} series={collection.place.appearance} cover/><small>Том {v.place.volumeNumber}</small><strong>{v.title}</strong></button>{more({kind:'book',item:v})}</article>)}</div></div></>}
    {!collection&&!rankedCases.length&&<div className="empty-room"><div><Crest/><h3>Ваш первый книжный шкаф</h3><p>Дайте ему имя, затем поставьте на полку первую книгу.</p>{!desktop()&&<p className="local-note">Книги хранятся в этом браузере. Очистка данных сайта удалит местную копию.</p>}<button className="primary" onClick={()=>add('case',null)}>Создать шкаф</button></div></div>}
    {!collection&&<div className="case-gallery" ref={gallery}>
      <div className="gallery-architecture" aria-hidden="true" ref={backdrop}>
        {rankedCases.map(c=><div className="gallery-bay" key={c.id}/>)}
      </div>
      {rankedCases.map((c,ci)=>{
      const shelves=ordered(data.shelves,c.id)
      return <section key={c.id} className="bookcase" aria-labelledby={'library-case-'+c.id} data-size={c.place.size??'regular'} data-theme={c.place.theme} data-target={drag?.kind==='case'&&target?.before===c.id} data-end-target={drag?.kind==='case'&&target?.before===''&&ci===rankedCases.length-1} {...zone('case',null,c.id,rankedCases[ci+1]?.id??'')}>
        <header className="case-crown" onContextMenu={e=>contextMenu({kind:'case',item:c},e)}><button aria-label={`Переместить шкаф „${c.title}“`} className="drag-grip" tabIndex={-1} {...dragHandle({kind:'case',item:c})} onClick={e=>{if(!e.detail||!suppressClick.current)action({kind:'case',item:c},'move')}}>⠿</button><Crest/><h3 id={'library-case-'+c.id}>{c.title}</h3>{more({kind:'case',item:c})}</header>
        <div className="cabinet-interior" data-end-target={drag?.kind==='shelf'&&target?.parent===c.id&&target.before===''} {...zone('shelf',c.id)}>
        {shelves.map((s,si)=>{const books=booksByShelf.get(s.id)??[], name=shelfLabel(s,data.shelves)
          const subject:Subject={kind:'shelf',item:s}
          return <section key={s.id} className="wood-shelf" aria-labelledby={'library-shelf-'+s.id} data-target={drag?.kind==='shelf'&&target?.before===s.id} {...zone('shelf',c.id,s.id,shelves[si+1]?.id??'')}>
            <h4 className="sr-only" id={'library-shelf-'+s.id}>{name}</h4>
            <div className="shelf-drop" {...zone('book',s.id)} data-target={drag?.kind==='book'&&target?.parent===s.id}>
            <ShelfSpace label={name} empty={!books.length} ornament={(ci*2+si)%4} onAdd={()=>add('book',s.id)}>{books.map((b,bi)=>{
              const a=b.place.appearance??defaults, info=bookSummary(data,b,stats)
              const {volumes,words}=info
              const here=target?.parent===s.id&&target.before===b.id&&drag?.kind==='book'
              const hint=(anchor:HTMLButtonElement)=>({anchor,info})
              return <motion.div className="shelf-slot" data-insert={here} key={b.id} layout={reduced||resizing?false:'position'} transition={{duration:reduced?0:.16}} animate={{paddingLeft:here?insertWidth:0}} {...zone('book',s.id,b.id,books[bi+1]?.id??'')}>
                <motion.button className="shelf-book" data-opening={opening===b.id} data-id={b.id} aria-label={b.title} aria-description={[info.kind,info.counts,info.description,spineAction,'Удерживайте корешок и отпустите для меню или перетащите книгу.'].filter(Boolean).join('. ')}
                  onPointerEnter={e=>{if(e.pointerType!=='touch'){spineHints.current?.pointer(hint(e.currentTarget))}}}
                  onPointerLeave={()=>spineHints.current?.pointer(null)}
                  onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))spineHints.current?.focus(hint(e.currentTarget))}}
                  onBlur={()=>spineHints.current?.focus(null)}
                  animate={{width:volumes.length?volumes.reduce((w,v)=>w+width(v.place.appearance??a,stats.get(v.id)?.words??0)+2,0):width(a,words),y:opening===b.id&&!reduced?-6:0,scale:opening===b.id&&!reduced?1.045:1,opacity:drag?.item.id===b.id ? 0.45 : 1}} transition={{duration:reduced?0:.14}}
                  {...dragHandle({kind:'book',item:b})}
                  aria-keyshortcuts="Shift+F10"
                  onKeyDown={e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')contextMenu({kind:'book',item:b},e)}}
                  onContextMenu={e=>contextMenu({kind:'book',item:b},e)}
                  onClick={e=>{if(!e.detail||!suppressClick.current)void select(b.id)}}>{volumes.length?volumes.map(v=><BookBinding key={v.id} book={v} series={a} words={stats.get(v.id)?.words}/>):<BookBinding book={b} words={words}/>}</motion.button>
              </motion.div>})}
              {drag?.kind==='book'&&target?.parent===s.id&&!target.before&&<span className="drop-end" style={{width:insertWidth}}/>}
            </ShelfSpace></div>
            <div className="shelf-board" onContextMenu={e=>contextMenu(subject,e)}>
              <button aria-label={`Переместить полку „${name}“`} className="drag-grip" tabIndex={-1} {...dragHandle(subject)} onClick={e=>{if(!e.detail||!suppressClick.current)action(subject,'move')}}>⠿</button>
              {s.title&&<span title={s.title}>{s.title}</span>}
              <button className="shelf-name" title={s.title||undefined} aria-label={`Название полки „${name}“`} onClick={()=>action(subject)}/>
              {more(subject)}
            </div>
          </section>})}
          {!shelves.length&&<button className="bare-shelf" onClick={()=>add('shelf',c.id)}>＋ Добавить полку</button>}
        </div><div className="case-foot"/></section>})}
      {!!rankedCases.length&&<button className="new-case" title="Создать шкаф" aria-label="Создать шкаф" onClick={()=>add('case',null)}>＋</button>}
    </div>}
    {!!stranded.length&&<aside><h3>Книги без доступной полки</h3>{stranded.map(b=><button key={b.id} onClick={()=>action({kind:'book',item:b},'move')}>{b.title} · Переместить</button>)}</aside>}
    <SpineCard ref={spineHints} hidden={!active||!!(collection||drag||menu||dialog||opening)}/>
    {drag&&createPortal(<><div className="drag-ghost" data-invalid={target===null?'':undefined} data-touch={drag.touchBook} aria-hidden="true" style={drag.touchBook?{left:point.x,top:point.y}:{left:point.x+10,top:point.y-30}}>{drag.kind==='book'?(drag.item.place.appearance?.form==='volumes'?ordered(data.books,drag.item.id):[drag.item]).map(v=><BookBinding key={v.id} book={v} series={v===drag.item?undefined:drag.item.place.appearance} words={stats.get(v.id)?.words}/>):drag.item.title}</div>
      {target===null&&<span aria-hidden="true" className="invalid-drop" style={{left:`clamp(4px, ${point.x+12}px, 100vw - 36px)`,top:Math.max(4,point.y-42)}}>⊘</span>}
    </>,document.body)}
    {menuState&&<ObjectMenu subject={menuState.subject} anchor={menuState.anchor}
      summary={menuState.subject.kind==='book'&&<BookSummary info={bookSummary(data,menuState.subject.item,stats)}/>}
      label={label(menuState.subject)} close={()=>setMenu(null)}
      open={()=>{void select(menuState.subject.item.id);setMenu(null)}}
      addShelf={()=>add('shelf',menuState.subject.item.id)}
      edit={mode=>action(menuState.subject,mode)}
      discard={()=>{setMenu(null);setUndo(null);removeBook(menuState.subject.item)}}/>}
    {dialog&&<ObjectDialog key={[dialog.kind,dialog.item?.id,dialog.mode].join('/')} data={data} dialog={dialog} stats={stats} close={()=>setDialog(null)} commit={commit}/>}
  </section>
}

