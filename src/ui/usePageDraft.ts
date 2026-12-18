import {useCallback,useEffect,useRef,useState} from 'react'
import type {JSONContent} from '@tiptap/react'
import type {Draft} from '../application/ports'
import type {Entry} from '../domain/catalog'
import {DraftQueue} from '../application/drafts'
import {checkedMarkdown,editable} from '../formats/markdown'
import {desktop,guardWindowClose} from '../system/windows'
import {setPreference} from '../system/preferences'
import {useLibrary,problem,copyText} from './library'

type Tone=''|'saved'|'saving'|'unsaved'

export function usePageDraft(active:boolean,report:(unsaved:boolean)=>void,setError:(message:string)=>void){
  const library=useLibrary()
  const [raw,setRaw]=useState(false),[epoch,setEpoch]=useState(0),[note,setNote]=useState<{text:string;tone:Tone}>({text:'',tone:''})
  const [fallback,setFallback]=useState('')
  const [copied,setCopied]=useState(false)
  const [drafts]=useState(()=>new DraftQueue(library))
  const timer=useRef<number|undefined>(undefined)
  const alive=useRef(true),sheet=useRef<HTMLDivElement>(null)
  const flush=useCallback(async()=>{
    clearTimeout(timer.current)
    await drafts.flush(saved=>{
      if(!alive.current)return
      if(!drafts.pending)setNote({text:'Сохранено · версия '+saved.meta.revision,tone:'saved'})
      setError('')
    })
  },[drafts])
  const leave=useCallback(async()=>{
    try{await flush();return true}catch(e){setError(problem(e));setNote({text:'Есть несохранённые изменения',tone:'unsaved'});return false}
  },[flush])
  useEffect(()=>report(note.tone==='unsaved'),[report,note.tone])
  useEffect(()=>{
    alive.current=true
    const cleanup=()=>{alive.current=false;clearTimeout(timer.current)}
    if(!desktop()){
      const warn=(event:BeforeUnloadEvent)=>{
        if(drafts.unsaved){event.preventDefault();event.returnValue=true}
      }
      window.addEventListener('beforeunload',warn)
      const onHide=()=>{if(document.hidden)void leave()}
      document.addEventListener('visibilitychange',onHide)
      return ()=>{cleanup();window.removeEventListener('beforeunload',warn);document.removeEventListener('visibilitychange',onHide)}
    }
    const unlisten=guardWindowClose(()=>drafts.unsaved,leave)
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
    if(e)setPreference('lastPage',e.meta.id)
    setFallback('');setCopied(false)
    clearTimeout(timer.current);drafts.select(e)
    setRaw(!editable(drafts.value.body))
    setEpoch(n=>n+1);setNote(e?{text:'Сохранено · версия '+e.meta.revision,tone:'saved'}:{text:'',tone:''})
  }
  function queue(change:Partial<Draft>){
    drafts.edit(change)
    setCopied(false);setFallback('')
    clearTimeout(timer.current)
    if(drafts.failure){setNote({text:'Есть несохранённые изменения',tone:'unsaved'});return}
    setNote({text:'Сохранение…',tone:'saving'})
    timer.current=window.setTimeout(()=>void leave(),500)
  }
  function edited(doc:JSONContent){
    try{queue({body:checkedMarkdown(doc)})}
    catch(e){
      setCopied(false);setFallback('')
      drafts.failure=problem(e)
      clearTimeout(timer.current)
      setError(drafts.failure)
      setNote({text:'Черновик открыт. Отмените неподдерживаемое изменение или скопируйте текст.',tone:'unsaved'})
    }
  }
  async function copyDraft(){
    setCopied(false)
    const text=drafts.failure?sheet.current?.querySelector<HTMLElement>('.ProseMirror')?.innerText:drafts.value.body
    if(text===undefined)return
    if(await copyText(text))setCopied(true)
    else setFallback(text)
  }
  function editTitle(title:string){queue({title})}
  function editSource(body:string){queue({body})}
  function switchEditor(){
    if(raw&&!editable(drafts.value.body))throw Error('Этот Markdown доступен в исходном виде')
    setRaw(!raw);setEpoch(n=>n+1)
  }
  const {title,body:source}=drafts.value
  const entry=drafts.current
  return {drafts,sheet,note,entry,title,raw,source,epoch,edited,editTitle,editSource,switchEditor,
    display,leave,copyDraft,copied,fallback}
}
