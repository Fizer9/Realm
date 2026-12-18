import {useLayoutEffect,useRef,useState} from 'react'
import type {Entry} from '../domain/catalog'
import {parse} from '../formats/markdown'
import {GrimoirePreview} from './Grimoire'
import {LibraryDialog} from './LibraryDialog'
import {problem} from './library'

export function VersionHistory({history,onClose,onRestore}:{history:Entry[];onClose:()=>void;onRestore:(version:Entry)=>Promise<void>}){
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
