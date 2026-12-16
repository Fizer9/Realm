import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import type { JSONContent } from '@tiptap/react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import './living-library.css'
import {CollectionRoom} from './CollectionRoom'
import {LibraryDialog} from './LibraryDialog'
import {Binding} from './Binding'
import {defaults} from '../storage/collection'
import { Grimoire,GrimoirePreview } from './Grimoire'
import { AstralLink } from './AstralLink'
import { escapeLayers,useEscape } from '../navigation/useSpaces'
import { checkedMarkdown, editable, parse } from '../storage/markdown'
import { desktop,library, problem, type Credentials,type LinkStatus,type Catalog, type Entry, type Meta } from '../storage/client'

type Pending={title:string;body:string}
type Tone=''|'saved'|'saving'|'unsaved'
const narrowReader=window.matchMedia('(max-width: 900px)')
function contents(pages:Meta[]){
  const children=new Map<string,Meta[]>(),seen=new Set<string>(),rows:{page:Meta;depth:number}[]=[]
  const sorted=[...pages].sort((a,b)=>(a.createdAt??'').localeCompare(b.createdAt??'')||a.id.localeCompare(b.id))
  for(const page of sorted){
    const parent=page.parentId??''
    const group=children.get(parent)
    if(group)group.push(page);else children.set(parent,[page])
  }
  function add(page:Meta,depth:number){
    if(seen.has(page.id))return
    seen.add(page.id);rows.push({page,depth})
    for(const child of children.get(page.id)??[])add(child,depth+1)
  }
  for(const page of children.get('')??[])add(page,0)
  for(const page of pages)add(page,0)
  return rows
}
function VersionHistory({history,onClose,onRestore}:{history:Entry[];onClose:()=>void;onRestore:(version:Entry)=>Promise<void>}){
  const [past,setPast]=useState<Entry|null>(null)
  const [source,setSource]=useState(false),[confirm,setConfirm]=useState(false)
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const request=useRef<HTMLButtonElement>(null),cancel=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{if(confirm)cancel.current?.focus()},[confirm])
  function dismissConfirmation(){setError('');setConfirm(false);request.current?.focus()}
  return <LibraryDialog title="История версий" onClose={()=>{if(!busy){if(confirm)dismissConfirmation();else onClose()}}}>
    <div className="version-list">{history.length?history.map(h=><button key={h.etag} disabled={confirm} aria-pressed={past?.etag===h.etag} onClick={()=>{setPast(h);setSource(false)}}>Версия {h.meta.revision} · {new Date(h.meta.updatedAt).toLocaleString()}</button>):<p>Предыдущих версий пока нет.</p>}</div>
    {past&&<>
      <div className="version-preview">{source?<pre>{past.body}</pre>:<GrimoirePreview key={past.etag} content={parse(past.body)}/>}</div>
      <button aria-pressed={source} disabled={confirm} onClick={()=>setSource(!source)}>Исходник</button>
      <button ref={request} aria-disabled={confirm} onClick={()=>setConfirm(true)}>Восстановить как новую версию</button>
      {confirm&&<div className="version-confirm">
        <p role="status">Восстановить версию {past.meta.revision}? Текущая останется в истории.</p>
        {error&&<p role="alert">{error}</p>}
        <button ref={cancel} disabled={busy} onClick={dismissConfirmation}>Отмена</button>
        <button disabled={busy} onClick={async()=>{
          setBusy(true);setError('')
          try{await onRestore(past)}catch(e){setError(problem(e))}finally{setBusy(false)}
        }}>Восстановить</button>
      </div>}
    </>}
  </LibraryDialog>
}
export type LibraryHandle = {prepareUpdate:()=>Promise<boolean>}
export function StoredLibrary({active,ref}:{active:boolean;ref?:Ref<LibraryHandle>}) {
  const [catalog,setCatalog]=useState<Catalog|null>(null),[book,setBook]=useState('')
  const [entry,setEntry]=useState<Entry|null>(null),[title,setTitle]=useState(''),[source,setSource]=useState('')
  const [raw,setRaw]=useState(false),[epoch,setEpoch]=useState(0),[note,setNote]=useState<{text:string;tone:Tone}>({text:'',tone:''}),[error,setError]=useState('')
  const [name,setName]=useState(''),[action,setAction]=useState(''),[busy,setBusy]=useState(false),[link,setLink]=useState(false)
  const [history,setHistory]=useState<Entry[]|null>(null)
  const [section,setSection]=useState('')
  const [narrow,setNarrow]=useState(narrowReader.matches)
  const [toc,setToc]=useState(!narrowReader.matches),[trash,setTrash]=useState(false),[tools,setTools]=useState(false)
  const tocToggle=useRef<HTMLButtonElement>(null)
  const [linkLabel,setLinkLabel]=useState(desktop()?'Локально':'На устройстве')
  const [session,setSession]=useState<Credentials|null>(null)
  const [syncing,setSyncing]=useState(false)
  const [syncError,setSyncError]=useState('')
  const current=useRef<Entry|null>(null),pending=useRef<Pending|null>(null),saving=useRef<Promise<void>|null>(null)
  const failure=useRef(''),timer=useRef<number|undefined>(undefined),lastBody=useRef(''),lastTitle=useRef('')
  const alive=useRef(true),sheet=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const resize=()=>{setNarrow(narrowReader.matches);setToc(!narrowReader.matches)}
    narrowReader.addEventListener('change',resize)
    return ()=>narrowReader.removeEventListener('change',resize)
  },[])
  // Another page or entry starts from the top; switching spaces keeps the position.
  useLayoutEffect(()=>{sheet.current?.scrollTo({top:0})},[entry?.meta.id,book])
  const flush=useCallback(async()=>{
    clearTimeout(timer.current)
    if(saving.current)await saving.current
    if(failure.current)throw Error(failure.current)
    if(!pending.current || !current.current)return
    const job=(async()=>{
      while(pending.current && current.current){
        const draft=pending.current;const old=current.current
        const saved=await library<Entry>('save',{id:old.meta.id,etag:old.etag,...draft})
        current.current=saved
        if(pending.current===draft)pending.current=null
        if(alive.current){
          setCatalog(c=>c?{...c,pages:c.pages.map(p=>p.id===saved.meta.id?{...saved.meta,words:saved.words}:p)}:c)
          setLinkLabel(value=>value==='Синхронизировано'?'Есть изменения':value)
          setNote({text:'Сохранено · версия '+saved.meta.revision,tone:'saved'});setError('')
        }
      }
    })()
    saving.current=job
    try{await job}finally{if(saving.current===job)saving.current=null}
  },[])
  const leave=useCallback(async()=>{
    try{await flush();return true}catch(e){setError(problem(e));setNote({text:'Есть несохранённые изменения',tone:'unsaved'});return false}
  },[flush])
  useImperativeHandle(ref,()=>({
    async prepareUpdate(){
      if(busy||syncing)throw Error('Дождитесь завершения работы с библиотекой и повторите попытку.')
      if((session||link)&&!window.confirm('После обновления потребуется снова ввести данные для синхронизации. Сохраните ключ и текст правок перед перезагрузкой. Продолжить?'))return false
      if(!await leave())throw Error('Не удалось сохранить страницу. Проверьте изменения в библиотеке.')
      return true
    },
  }),[busy,syncing,session,link,leave])
  useEffect(()=>{
    alive.current=true
    const cleanup=()=>{alive.current=false;clearTimeout(timer.current)}
    if(!desktop()){
      const onHide=()=>{if(document.hidden)void leave()}
      document.addEventListener('visibilitychange',onHide)
      return ()=>{cleanup();document.removeEventListener('visibilitychange',onHide)}
    }
    const handle=getCurrentWindow()
    const unlisten=handle.onCloseRequested(async e=>{if(!pending.current && !saving.current && !failure.current)return;e.preventDefault();if(await leave())await handle.destroy()})
    void unlisten.catch(e=>setError(problem(e)))
    return ()=>{cleanup();void unlisten.then(fn=>fn()).catch(()=>{})}
  },[leave])
  useEffect(()=>{
    if(!active){void leave();return}
    const shortcut=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();void leave()}}
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[active,leave])
  function display(e:Entry|null){
    clearTimeout(timer.current);current.current=e;pending.current=null;failure.current=''
    lastBody.current=e?.body ?? '';lastTitle.current=e?.meta.title ?? ''
    setEntry(e);setTitle(lastTitle.current);setSource(lastBody.current);setRaw(!editable(lastBody.current))
    setEpoch(n=>n+1);setHistory(null);setNote(e?{text:'Сохранено · версия '+e.meta.revision,tone:'saved'}:{text:'',tone:''})
  }
  async function refresh(){
    const c=await library<Catalog>('list');setCatalog(c);return c
  }
  async function refreshAfterChange(){
    const c=await refresh()
    setLinkLabel(value=>value==='Синхронизировано'?'Есть изменения':value)
    return c
  }
  async function reload(preferredBook?:string,pageId?:string) {
    const c=await refresh()
    const selected=c.books.find(b=>b.id===preferredBook)?.id ?? ''
    setTools(false)
    const pages=c.pages.filter(p=>p.grimoireId===selected)
    const id=pages.find(p=>p.id===pageId)?.id ?? contents(pages)[0]?.page.id
    display(id?await library<Entry>('open',{id}):null);setBook(selected)
    if(narrowReader.matches)setToc(false)
  }
  async function status(){
    const s=await library<LinkStatus>('status')
    const local=desktop()?'Локально':'На устройстве'
    setLinkLabel(s.conflicts.length?'Конфликт':s.bound?(s.pending||!s.lastSuccess?'Есть изменения':'Синхронизировано'):local)
  }
  useEffect(()=>{void reload().then(status).catch(e=>setError(problem(e)))},[])
  async function work(f:()=>Promise<void>){
    setBusy(true);setError('')
    try{await flush();await f()}catch(e){setError(problem(e))}finally{setBusy(false)}
  }
  function queue(){
    pending.current={title:lastTitle.current,body:lastBody.current};setNote({text:'Сохранение…',tone:'saving'});clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>void leave(),500)
  }
  function edited(doc:JSONContent){
    try{lastBody.current=checkedMarkdown(doc);failure.current='';queue()}
    catch(e){failure.current=problem(e);clearTimeout(timer.current);setError(failure.current);setNote({text:'Черновик открыт. Отмените неподдерживаемое изменение или скопируйте текст.',tone:'unsaved'})}
  }
  async function restore(v:Entry){
    if(!current.current || v.meta.id!==current.current.meta.id)throw Error('Выберите исходную страницу')
    const saved=await library<Entry>('save',{id:v.meta.id,etag:current.current.etag,title:v.meta.title,body:v.body})
    await reload(book,saved.meta.id)
  }
  const changed=async()=>{await reload(book,current.current?.meta.id);await status();setSyncError('')}
  const refreshAfterSync=useEffectEvent(async()=>{
    await status()
    const previous=current.current
    if(!previous){if(!busy)await refresh();return}
    const latest=await library<Catalog>('list')
    const present=latest.pages.some(p=>p.id===previous.meta.id)
    const next=present?await library<Entry>('open',{id:previous.meta.id}):null
    // Keep a draft typed while the remote request was in flight.
    if(previous!==current.current||pending.current||saving.current||failure.current)return
    setCatalog(latest)
    if(previous.etag!==next?.etag)display(next)
    if(!latest.books.some(item=>item.id===book))setBook('')
  })
  const autoSync=useEffectEvent(async()=>{
    if(!session||link||!navigator.onLine||document.hidden)return
    if(busy||syncing||saving.current||pending.current||document.querySelector('dialog[open]'))return 'retry'
    setSyncing(true)
    try{
      await library('sync',session)
      await refreshAfterSync()
      setSyncError('')
    }catch(e){setSyncError(problem(e))}
    finally{setSyncing(false)}
  })
  useEffect(()=>{
    if(!session||link)return
    let timeout:number,disposed=false
    const schedule=()=>{
      clearTimeout(timeout)
      timeout=window.setTimeout(async()=>{
        if(await autoSync()==='retry'&&!disposed)schedule()
      },5000)
    }
    schedule()
    window.addEventListener('realm-library-change',schedule)
    window.addEventListener('online',schedule)
    document.addEventListener('visibilitychange',schedule)
    return ()=>{
      disposed=true
      clearTimeout(timeout)
      window.removeEventListener('realm-library-change',schedule)
      window.removeEventListener('online',schedule)
      document.removeEventListener('visibilitychange',schedule)
    }
  },[session,link,active])
  const selected=catalog?.books.find(i=>i.id===book)
  const pages=catalog?.pages.filter(p=>p.grimoireId===book)??[]
  const thematic=selected?.place.appearance?.form==='grimoire'
  const orderedPages=thematic?contents(pages):[...pages].sort((a,b)=>(a.createdAt??'').localeCompare(b.createdAt??'')||a.id.localeCompare(b.id)).map(page=>({page,depth:0}))
  const showToc=toc&&(selected?.place.appearance?.form!=='scroll'||pages.length>1)
  function newPage(){setName('');setSection('');setAction('newPage')}
  function service(task:()=>Promise<void>){setTools(false);void work(task)}
  function back(){void work(async()=>{const previous=book;await reload();if(desktop())await status();requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-id="'+previous+'"]')?.focus({preventScroll:true}))})}
  function closeLink(){if(!syncing)void work(async()=>{setLink(false);await status()})}
  function openLink(){if(!syncing)void work(async()=>setLink(true))}
  // Escape repeats the «←» buttons: one level up, saving the page first.
  useEscape('library',()=>{
    if(link){closeLink();return true}
    if(!selected)return
    if(narrow&&showToc){setToc(false);tocToggle.current?.focus();return true}
    if(!busy)back()
    return true
  },escapeLayers.view)
  return <section className="stored-library" aria-busy={busy}>
    {busy&&<div className="library-progress" role="progressbar" aria-label="Библиотека занята"/>}
    {error&&<div className="library-error" role="alert"><p>{error}</p><button onClick={()=>void work(changed)}>Повторить</button>
    {current.current&&<button onClick={()=>void navigator.clipboard.writeText(lastBody.current).catch(e=>setError(problem(e)))}>Скопировать Markdown</button>}
    {pending.current&&!failure.current&&<button onClick={async()=>{const draft=pending.current;if(!draft)return
      try{const copy=await library<Meta>('newPage',{book,title:(draft.title||'Черновик')+' (копия)'})
        const e=await library<Entry>('open',{id:copy.id});await library('save',{id:copy.id,etag:e.etag,title:copy.title,body:draft.body})
        await reload(book,copy.id);setError('')}catch(e){setError(problem(e))}
    }}>Сохранить черновик отдельной страницей</button>}</div>}
    {!link&&(syncError||linkLabel==='Конфликт')&&<button className="sync-warning" disabled={syncing} onClick={openLink}>Астральная связь · {syncError||'Конфликт версий'}</button>}
    {catalog&&<div className="room-view" hidden={!!book||link}><CollectionRoom data={catalog} refresh={refreshAfterChange} open={reload} busy={busy} active={active&&!book&&!link} onLink={openLink} linkLabel={syncing?'Синхронизация…':linkLabel} onTrash={()=>setTrash(true)} onError={setError}/></div>}
    {link?<div className="connection-view"><button disabled={syncing} onClick={closeLink}>← Вернуться в библиотеку</button>
      <AstralLink page={entry?.meta.id} changed={changed} restore={restore} session={session} setSession={setSession} setWorking={setSyncing}/></div>:
    selected&&<div className="reader" data-form={selected.place.appearance?.form}><header className="reader-nav">
      <button title="Вернуться к шкафу" aria-label={selected.place.appearance?.form==='volume'?'Вернуться к собранию':'Вернуться к шкафу'} disabled={busy} onClick={back}>←</button>
      <h3 title={selected.title}>{selected.title}</h3><small role="status" title={note.text} data-tone={note.tone||undefined}>{note.tone&&<i className="status-dot" aria-hidden="true"/>}{note.tone==='saved'&&<span aria-hidden="true">✓ </span>}{narrow&&note.tone==='saved'?'Сохранено':note.text}</small>
      <button ref={tocToggle} aria-label="Содержание" aria-pressed={showToc} onClick={()=>setToc(!toc)}>☰</button>
      <button aria-label="Действия страницы" onClick={()=>setTools(true)}>⋯</button></header>
      <div className="reader-columns">
      {showToc&&<aside className="book-toc" aria-label="Содержание">
        <Binding a={selected.place.appearance??defaults} title={selected.title} cover/><h4>Содержание</h4>
        {orderedPages.map(({page:p,depth})=><button key={p.id} style={{paddingInlineStart:8+Math.min(depth,5)*11}} aria-current={p.id===entry?.meta.id?'page':undefined} disabled={busy} onClick={()=>void work(()=>reload(book,p.id))}>{p.title}</button>)}
        <button onClick={newPage}>{thematic?'＋ Новая запись':'＋ Новая страница'}</button>
        {thematic&&entry&&<><h4>Связанные записи</h4>{entry.meta.links?.map(id=>{const target=pages.find(p=>p.id===id);return target&&<button key={id} onClick={()=>void work(()=>reload(book,id))}>{target.title}</button>})}
        <button disabled={pages.length<2} onClick={()=>setAction('links')}>Настроить связи</button></>}</aside>}
      <div className="manuscript" ref={sheet} onClick={()=>{if(narrow&&toc)setToc(false)}}><div className="sheet"><fieldset disabled={busy}>
        {entry?<><input className="page-title" aria-label="Название страницы" value={title} onChange={e=>{setTitle(e.target.value);lastTitle.current=e.target.value;queue()}}/>
        {raw?<textarea aria-label="Исходный Markdown" value={source} onChange={e=>{setSource(e.target.value);lastBody.current=e.target.value;failure.current='';queue()}}/>:
        <Grimoire key={epoch} stored draft={parse(entry.body)} save={edited}/>}</>:<button onClick={newPage}>Создать первую страницу</button>}
      </fieldset></div></div></div></div>}
    {!catalog&&!error&&<><p className="sr-only" role="status">Открывается библиотека…</p><div className="library-skeleton" aria-hidden="true"><i/><i/><i/></div></>}
    {tools&&<LibraryDialog title="Действия страницы" onClose={()=>setTools(false)}><div className="object-menu">
      <button onClick={()=>{setTools(false);newPage()}}>Новая страница</button>
      {entry&&<><button onClick={()=>service(async()=>{await flush();setNote({text:'Сохранено',tone:'saved'})})}>Сохранить</button>
      <button onClick={()=>service(async()=>setHistory(await library<Entry[]>('history',{id:entry.meta.id})))}>История версий</button>
      <button onClick={()=>service(async()=>{if(raw&&!editable(lastBody.current))throw Error('Этот Markdown доступен в исходном виде');setSource(lastBody.current);setEntry(current.current);setRaw(!raw);setEpoch(n=>n+1)})}>{raw?'Визуальный редактор':'Исходный Markdown'}</button>
      <button onClick={()=>service(async()=>{await library('delete',{id:entry.meta.id,etag:current.current!.etag});await reload(book)})}>В корзину</button></>}
      <button onClick={()=>{setTools(false);setTrash(true)}}>Корзина</button>
      <button disabled={syncing} onClick={()=>{setTools(false);openLink()}}>Астральная связь</button></div></LibraryDialog>}
    {action==='links'&&entry&&<LibraryDialog title="Связанные записи" onClose={()=>setAction('')}><div className="object-menu">{pages.filter(p=>p.id!==entry.meta.id).map(p=><button key={p.id} disabled={busy} aria-pressed={entry.meta.links?.includes(p.id)??false} onClick={()=>void work(async()=>{
      const live=current.current!;await library('toggleLink',{id:live.meta.id,etag:live.etag,target:p.id});await reload(book,live.meta.id)
    })}>{entry.meta.links?.includes(p.id)?'✓ ': '＋ '}{p.title}</button>)}</div></LibraryDialog>}
    {action==='newPage'&&<LibraryDialog title="Новая страница" onClose={()=>setAction('')}><form onSubmit={e=>{e.preventDefault();void work(async()=>{const p=await library<Meta>('newPage',{book,title:name,parent:section||undefined});await reload(book,p.id);setAction('')})}}>
      <label>Название<input autoFocus required value={name} onChange={e=>setName(e.target.value)}/></label>{thematic&&pages.length>0&&<label>Раздел<select aria-label="Раздел" value={section} onChange={e=>setSection(e.target.value)}><option value="">В начале содержания</option>{pages.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>}<button disabled={busy}>Создать</button></form></LibraryDialog>}
    {history&&<VersionHistory history={history} onClose={()=>setHistory(null)} onRestore={async version=>{await flush();await restore(version)}}/>}
    {trash&&<LibraryDialog title="Корзина" onClose={()=>setTrash(false)}>{catalog?.trash.length?catalog.trash.map(p=><button key={p.id} onClick={()=>void work(async()=>{await library('undelete',{id:p.id});await reload(p.grimoireId,p.id);setTrash(false)})}>Восстановить «{p.title}»</button>):<p>Корзина пуста.</p>}</LibraryDialog>}
    </section>
}

