import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import {usePageDraft} from './usePageDraft'
import {VersionHistory} from './VersionHistory'
import './living-library.css'
import './book-design.css'
import './reader.css'
import {useLibraryHistory} from '../navigation/useLibraryHistory'
import {CollectionRoom} from './CollectionRoom'
import {LibraryDialog,type DialogState} from './LibraryDialog'
import {pageLabels} from './collectionLabels'
import {Icon} from './Icon'
import {ReadingSettings,useReadingSettings} from './ReadingSettings'
import {BookReader} from './BookReader'
import {DeleteBook,Trash} from './Trash'
import type {Item} from '../domain/collection'
import { AstralLink } from './AstralLink'
import { escapeLayers,useEscape } from '../navigation/useSpaces'
import {useLibrary,useLibraryState,problem} from './library'
import {desktop} from '../system/windows'
import {bookLocation,pagesOf,restoreOptions,type Entry,type Meta} from '../domain/catalog'
import {useLibrarySync} from './useLibrarySync'

const narrowReader=window.matchMedia('(max-width: 900px)')
export type LibraryHandle = {showCabinets:()=>void;prepareUpdate:()=>Promise<boolean>}
export function StoredLibrary({active,ref,target,consumed,report}:{active:boolean;report:(value:boolean)=>void;target:string;consumed:()=>void;ref?:Ref<LibraryHandle>}) {
  const library=useLibrary()
  const {catalog}=useLibraryState()
  const [book,setBook]=useState('')
  const navigation=useRef(0)
  const [error,setError]=useState('')
  const [name,setName]=useState(''),[action,setAction]=useState(''),[busy,setBusy]=useState(false),[link,setLink]=useState(false)
  const [history,setHistory]=useState<Entry[]|null>(null)
  const [objectDialog,setObjectDialog]=useState<DialogState|null>(null)
  const [groupId,setGroupId]=useState('')
  const focusNew=useRef(false)
  // Restore focus after React has revealed the shelf, even on a slow frame.
  const previousLocation=useRef({book,groupId})
  useLayoutEffect(()=>{
    const previous=previousLocation.current
    previousLocation.current={book,groupId}
    if(!active||book||link)return
    const id=groupId?previous.book:previous.groupId||previous.book
    if(!id||id===groupId)return
    const trigger=document.querySelector<HTMLElement>('.room-view [data-id="'+CSS.escape(id)+'"]')
    if(!trigger)return
    trigger.focus({preventScroll:true})
    trigger.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    trigger.dataset.returned=''
    const timer=window.setTimeout(()=>delete trigger.dataset.returned,750)
    return ()=>{clearTimeout(timer);delete trigger.dataset.returned}
  },[active,book,groupId,link])
  const [remove,setRemove]=useState<Item|null>(null)
  const [undo,setUndo]=useState<{kind:'book'|'page';id:string;title:string}|null>(null)
  const [section,setSection]=useState('')
  const reading=useReadingSettings()
  const [focusMode,setFocusMode]=useState(false)
  const [narrow,setNarrow]=useState(narrowReader.matches)
  const [contentsOpen,setContentsOpen]=useState({reading:!narrowReader.matches,focus:false})
  const tocMode=focusMode?'focus':'reading'
  const toc=contentsOpen[tocMode]
  function setToc(open:boolean){setContentsOpen(previous=>({...previous,[tocMode]:open}))}
  const [trash,setTrash]=useState(false),[tools,setTools]=useState(false)
  const tocToggle=useRef<HTMLButtonElement>(null)
  const draft=usePageDraft(active,report,setError)
  const {drafts,sheet,note,entry,title,raw,switchEditor,display,leave,copyDraft,copied,fallback}=draft
  const {session,setSession,syncing,setSyncing,syncError,linkLabel,synchronize,changed}=
    useLibrarySync({active,link,busy,drafts,prepareRefresh})
  useEffect(()=>{
    const resize=()=>{setNarrow(narrowReader.matches);setContentsOpen({reading:!narrowReader.matches,focus:false})}
    narrowReader.addEventListener('change',resize)
    return ()=>narrowReader.removeEventListener('change',resize)
  },[])
  // Keep a place only when leaving for the shelf. Explicit page choices take precedence.
  const places=useRef(new Map<string,{page:string;top:number}>())
  useLayoutEffect(()=>{
    const place=places.current.get(book)
    sheet.current?.scrollTo({top:place&&place.page===entry?.meta.id?place.top:0})
    places.current.delete(book)
  },[entry?.meta.id,book])
  function openFromShelf(id:string,page?:string,fresh?:boolean){
    return reload(id,page??places.current.get(id)?.page,fresh)
  }
  useImperativeHandle(ref,()=>({
    showCabinets(){
      if(!busy&&(!link||!syncing)&&(book||groupId||link))back('cabinets')
    },
    async prepareUpdate(){
      if(busy||syncing)throw Error('Дождитесь завершения работы с библиотекой и повторите попытку.')
      if((session||link)&&!window.confirm('После обновления потребуется снова ввести данные для синхронизации. Сохраните ключ и текст правок перед перезагрузкой. Продолжить?'))return false
      if(!await leave())throw Error('Не удалось сохранить страницу. Проверьте изменения в библиотеке.')
      return true
    },
  }))
  const {list:refresh,status}=library
  function selectBook(id:string,opened:Entry|null){
    if(id!==book||!!opened!==!!entry){
      setFocusMode(!!opened)
      setContentsOpen(previous=>({...previous,focus:false}))
    }
    setBook(id)
  }
  // Capture the reader before sync starts. Applying a delayed response must
  // never replace newer edits or reopen a book that the reader has left.
  function prepareRefresh(){
    const at=navigation.current, previous=drafts.current
    const unchanged=()=>at===navigation.current&&previous===drafts.current&&!drafts.unsaved
    return async()=>{
      const [catalog]=await Promise.all([refresh(unchanged),status()])
      if(!book||!unchanged())return
      const next=await library.readBook(catalog,book,previous?.meta.id)
      if(!unchanged())return
      if(previous?.etag!==next.entry?.etag)display(next.entry)
      selectBook(next.book,next.entry)
      setGroupId(next.group)
    }
  }
  async function reload(preferredBook?:string,pageId?:string,fresh=false) {
    const at=++navigation.current
    const {book:selected,group,entry:opened}=await library.readBook(await refresh(),preferredBook,pageId)
    if(at!==navigation.current)return
    if(!selected&&book&&entry&&sheet.current){
      places.current.set(book,{page:entry.meta.id,top:sheet.current.scrollTop})
    }
    setTools(false)
    focusNew.current=fresh
    setHistory(null)
    // Commit the book and its parent together so history moves once, even from a volume.
    if(preferredBook!==undefined||pageId)setGroupId(group)
    if(preferredBook==='')setLink(false)
    display(opened);selectBook(selected,opened)
    if(narrowReader.matches)setToc(false)
  }
  useLayoutEffect(()=>{
    if(!active||!entry||!focusNew.current||action||busy||document.querySelector('dialog[open]'))return
    const el=sheet.current?.querySelector<HTMLElement>('.tiptap')
    if(el){focusNew.current=false;el.focus()}
  },[active,entry,action,busy])
  useLibraryHistory(active,{group:groupId,book,page:entry?.meta.id,link},async target=>{
    if(syncing||busy||!await leave())return false
    try{
      if(target.book!==book||target.page!==entry?.meta.id)await reload(target.book,target.page)
      if(link&&!target.link)await status()
      setLink(target.link)
      setGroupId(catalog?.books.some(b=>b.id===target.group)?target.group:'')
      return true
    }catch(e){setError(problem(e));return false}
  })
  useEffect(()=>{void refresh().then(status).catch(e=>setError(problem(e)))},[])
  const follow=useEffectEvent((id:string)=>work(async()=>{
    await reload(undefined,id)
    setLink(false)
    await status()
  }))
  useEffect(()=>{
    if(active&&target&&catalog&&!busy&&!syncing){
      consumed()
      void follow(target)
    }
  },[active,target,!!catalog,busy,syncing])
  async function work(f:()=>Promise<void>){
    setBusy(true);setError('')
    try{if(await leave())await f()}catch(e){setError(problem(e))}finally{setBusy(false)}
  }
  useEffect(()=>{
    if(!undo)return
    const timeout=setTimeout(()=>setUndo(null),9000)
    return ()=>clearTimeout(timeout)
  },[undo])
  async function restore(v:Entry){
    if(!await leave())throw Error('Не удалось сохранить страницу')
    const saved=await library.restoreVersion(drafts.current,v)
    await reload(book,saved.meta.id)
  }
  const selected=catalog?.books.find(i=>i.id===book)
  const pages=catalog?pagesOf(catalog,book):[]
  const thematic=selected?.place.appearance?.form==='grimoire'
  const labels=pageLabels(selected)
  const hasContents=selected?.place.appearance?.form!=='scroll'||pages.length>1
  const showToc=toc&&hasContents
  function newPage(){setName('');setSection('');setAction('newPage')}
  function service(task:()=>Promise<void>){setTools(false);void work(task)}
  function back(destination:'parent'|'cabinets'='parent'){
    void work(async()=>{
      await reload(destination==='cabinets'?'':groupId)
      if(desktop()||link)await status()
    })
  }
  function discard(item:Item){
    void work(async()=>{
      const source=document.querySelector<HTMLElement>('[data-id="'+CSS.escape(item.id)+'"]')
      const shelf=source?.closest('.shelf-space,.volume-grid')
      const books=Array.from(shelf?.querySelectorAll<HTMLElement>('[data-id]')??[])
      const index=source?books.indexOf(source):-1
      const next=books[index+1]??books[index-1]??shelf?.querySelector<HTMLElement>('.place-new')
      await library.discardBook(item)
      setRemove(null)
      setUndo({kind:'book',id:item.id,title:item.title})
      await reload()
      requestAnimationFrame(()=>(next??document.querySelector<HTMLElement>('.collection-tools button,.place-new'))?.focus())
    })
  }
  function restoreBook(item:Item,parent:string){
    void work(async()=>{
      await library.restoreBook(item,parent)
      setTrash(false);setUndo(null)
      await refresh()
      requestAnimationFrame(()=>document.querySelector<HTMLElement>('[data-id="'+item.id+'"]')?.focus())
    })
  }
  function restorePage(p:Meta){
    void work(async()=>{
      await library.undelete({id:p.id})
      await reload(p.grimoireId,p.id);setTrash(false);setUndo(null)
    })
  }
  function closeLink(){if(!syncing)void work(async()=>{setLink(false);await status()})}
  function openLink(){if(!syncing)void work(async()=>setLink(true))}
  // Escape repeats the «←» buttons: one level up, saving the page first.
  useEscape('library',()=>{
    if(link){closeLink();return true}
    if(!selected)return
    if(narrow&&showToc){setToc(false);tocToggle.current?.focus();return true}
    if(focusMode){setFocusMode(false);return true}
    if(!busy)back()
    return true
  },escapeLayers.view)
  return <section className="stored-library" aria-busy={busy}>
    {busy&&<div className="library-progress" role="progressbar" aria-label="Библиотека занята"/>}
    {error&&!remove&&!trash&&<div className="library-error" role="alert"><p>{error}</p>
      {drafts.failure?<p>Скопируйте текст без оформления или отмените изменение в редакторе.</p>:<button onClick={()=>void work(changed)}>Повторить</button>}
    {drafts.current&&<button onClick={()=>void copyDraft()}>{drafts.failure?'Скопировать текущий текст':'Скопировать Markdown'}</button>}
      {copied&&<p role="status">Скопировано</p>}
      {fallback&&<label>Выделите текст и скопируйте вручную<textarea readOnly onFocus={e=>e.target.select()} value={fallback}/></label>}
    {drafts.pending&&!drafts.failure&&<button onClick={async()=>{const draft=drafts.pending;if(!draft)return
      try{const copy=await library.copyDraft(book,draft)
        await reload(book,copy.id);setError('')}catch(e){setError(problem(e))}
    }}>Сохранить черновик отдельной страницей</button>}</div>}
    {!link&&(syncError||linkLabel==='Конфликт')&&<button className="sync-warning" disabled={syncing} onClick={openLink}>Астральная связь · {syncError||'Конфликт версий'}</button>}
    {catalog&&<CollectionRoom dialog={objectDialog} setDialog={setObjectDialog} groupId={groupId} setGroupId={setGroupId} removeBook={item=>{setError('');setRemove(item)}} data={catalog} refresh={refresh} open={openFromShelf} active={active&&!book&&!link} onLink={openLink} linkLabel={syncing?'Синхронизация…':linkLabel} onTrash={()=>setTrash(true)} onError={setError}/>}
    {link?<div className="connection-view"><button disabled={syncing} onClick={closeLink}>← Вернуться в библиотеку</button>
      <AstralLink historyLabel={labels.history} titles={new Map([...(catalog?.pages??[]),...(catalog?.books??[]),...(catalog?.shelves??[]),...(catalog?.cases??[])].map(i=>[i.id,i.title]))} page={entry?.meta.id} changed={changed} synchronize={synchronize} restore={restore} session={session} setSession={setSession} busy={syncing} setWorking={setSyncing}/></div>:
    selected&&<div className="reader" style={reading.style} data-night={reading.settings.night} data-focus-mode={focusMode} data-form={selected.place.appearance?.form}><header className="reader-nav">
      <button title="Вернуться к шкафу" aria-label={selected.place.appearance?.form==='volume'?'Вернуться к собранию':'Вернуться к шкафу'} disabled={busy} onClick={()=>back()}><Icon name="back"/></button>
      <h3 title={selected.title}>{selected.title}</h3>
      <small role="status" title={note.text} data-tone={note.tone||undefined}>{note.tone&&<i className="status-dot" aria-hidden="true"/>}{note.tone==='saved'&&<span aria-hidden="true">✓ </span>}{narrow&&note.tone==='saved'?'Сохранено':note.text}</small>
      {hasContents&&<button ref={tocToggle} aria-label="Содержание" title="Содержание" aria-pressed={showToc} onClick={()=>setToc(!toc)}><Icon name="contents"/></button>}
      <button title={labels.actions} aria-label={labels.actions} onClick={()=>setTools(true)}><Icon name="more"/></button></header>
      <BookReader key={selected.id} selected={selected} series={catalog?bookLocation(catalog,selected).group?.place.appearance:undefined} pages={pages} draft={draft} busy={busy} showToc={showToc} focusMode={focusMode}
        open={id=>void work(()=>reload(book,id))} create={newPage} links={()=>setAction('links')}
        onPaperClick={()=>{if(narrow&&toc)setToc(false)}}/>
    </div>}
    {!catalog&&!error&&<><p className="sr-only" role="status">Открывается библиотека…</p><div className="library-skeleton" aria-hidden="true"><i/><i/><i/></div></>}
    {action==='reading'&&<ReadingSettings reading={reading} close={()=>setAction('')}/>}
    {tools&&<LibraryDialog title={labels.actions} onClose={()=>setTools(false)}><div className="object-menu">
      <div className="page-context"><small>Книга · {selected?.title}</small><strong>{title}</strong><small>{note.tone==='saved'?'Сохранено на устройстве':note.text} · {syncing?'Синхронизация…':linkLabel}</small></div>
      <button onClick={()=>{setTools(false);setFocusMode(!focusMode)}}>{focusMode?'Выйти из режима письма':'Режим письма'}</button>
      <button onClick={()=>{setTools(false);setAction('reading')}}>Вид страницы <Icon name="type"/></button>
      {selected&&<button onClick={()=>service(async()=>setObjectDialog({kind:'book',item:selected,parent:selected.place.parent}))}>{selected.place.appearance?.form==='volume'?'Оформление тома':'Оформление книги'}</button>}
      {entry&&!showToc&&<button onClick={()=>{setTools(false);newPage()}}>{labels.create}</button>}
      {entry&&<>
      <button onClick={()=>service(async()=>setHistory(await library.history({id:entry.meta.id})))}>История версий</button>
      <button onClick={()=>service(async()=>switchEditor())}>{raw?'Визуальный редактор':'Исходный Markdown'}</button>
      <button onClick={()=>service(async()=>{await library.deletePage({id:entry.meta.id,etag:drafts.current!.etag})
        setUndo({kind:'page',id:entry.meta.id,title});await reload(book)
        })}>{labels.remove}</button></>}
      {selected&&<button className="danger-action" onClick={()=>{setTools(false);setRemove(selected)}}>Удалить книгу…</button>}
      <button onClick={()=>{setTools(false);setTrash(true)}}>Корзина</button>
      <button disabled={syncing} onClick={()=>{setTools(false);openLink()}}>Синхронизация · Астральная связь</button></div></LibraryDialog>}
    {action==='links'&&entry&&<LibraryDialog title="Связанные записи" onClose={()=>setAction('')}><div className="object-menu">{pages.filter(p=>p.id!==entry.meta.id).map(p=><button key={p.id} disabled={busy} aria-pressed={entry.meta.links?.includes(p.id)??false} onClick={()=>void work(async()=>{
      const live=drafts.current!;await library.toggleLink({id:live.meta.id,etag:live.etag,target:p.id});await reload(book,live.meta.id)
    })}>{entry.meta.links?.includes(p.id)?'✓ ': '＋ '}{p.title}</button>)}</div></LibraryDialog>}
    {action==='newPage'&&<LibraryDialog title={labels.create} onClose={()=>setAction('')}><form onSubmit={e=>{e.preventDefault();void work(async()=>{const p=await library.newPage({book,title:name,parent:section||undefined});await reload(book,p.id,true);setAction('')})}}>
      <label>Название<input autoFocus required value={name} onChange={e=>setName(e.target.value)}/></label>{thematic&&pages.length>0&&<label>Раздел<select aria-label="Раздел" value={section} onChange={e=>setSection(e.target.value)}><option value="">В начале содержания</option>{pages.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>}<button disabled={busy}>Создать</button></form></LibraryDialog>}
    {history&&<VersionHistory history={history} onClose={()=>setHistory(null)} onRestore={restore}/>}
    {remove&&catalog&&<DeleteBook data={catalog} busy={busy} item={remove} close={()=>{if(!busy)setRemove(null)}} confirm={()=>discard(remove)} error={error}/>}
    {trash&&catalog&&<Trash data={catalog} busy={busy} close={()=>{if(!busy)setTrash(false)}} book={restoreBook} page={restorePage} error={error}/>}
    {!!catalog?.changedInTrash?.length&&!link&&!book&&<button className="sync-warning" onClick={()=>setTrash(true)}>В корзине есть книги с новыми изменениями</button>}
    {undo&&!link&&<div className="trash-notice" role="status"><span>В корзине · {undo.title}</span>
      <button disabled={busy} onClick={()=>{
        const b=undo.kind==='book'&&catalog?.discarded?.find(i=>i.id===undo.id)
        const p=catalog?.trash.find(i=>i.id===undo.id)
        const parent=b&&catalog&&restoreOptions(catalog,b).parent
        if(b&&parent)restoreBook(b,parent)
        else if(p)restorePage(p)
        else setTrash(true)
      }}>Вернуть</button><button aria-label="Скрыть сообщение" onClick={()=>setUndo(null)}>×</button>
    </div>}
    </section>
}

