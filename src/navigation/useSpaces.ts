import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {isDestination,type Space} from './rooms'

type Route={space:Space; index:number}
function readRoute():Route {
  const route=window.history.state?.realmSpace
  return route && Number.isSafeInteger(route.index) && (route.space==='hall'||isDestination(route.space))
    ? route : {space:'hall',index:0}
}
type EscapeHandler=(event:KeyboardEvent)=>boolean|void
// A space hands Escape to its own components before the shell acts on the key.
// The most nested layer speaks first; a handler that returns true has consumed the key.
export const escapeLayers={form:2,view:1}
const escapeHandlers=new Set<{space:Space|null;layer:number;run:EscapeHandler}>()
export function useEscape(space:Space|null,handler:EscapeHandler,layer=0){
  const latest=useRef(handler)
  useLayoutEffect(()=>{latest.current=handler})
  useEffect(()=>{
    const entry={space,layer,run:(event:KeyboardEvent)=>latest.current(event)}
    escapeHandlers.add(entry)
    return ()=>{escapeHandlers.delete(entry)}
  },[space,layer])
}
export function useSpaces(){
  const [route,setRoute]=useState(readRoute)
  const current=useRef(route)
  const [visited,setVisited]=useState<Space[]>([route.space])
  const [escapeHint,setEscapeHint]=useState(false),armed=useRef(false),hintTimer=useRef<number|undefined>(undefined)
  const show=useCallback((next:Route)=>{
    current.current=next
    setVisited(previous=>previous.includes(next.space)?previous:[...previous,next.space])
    setRoute(next)
  },[])
  const navigate=useCallback((space:Space)=>{
    if(space===current.current.space||document.querySelector('dialog[open]'))return
    const next={space,index:current.current.index+1}
    window.history.pushState({...window.history.state,libraryPanel:null,realmSpace:next},'')
    show(next)
  },[show])
  const disarm=useCallback(()=>{clearTimeout(hintTimer.current);armed.current=false;setEscapeHint(false)},[])
  useEffect(()=>{disarm()},[route,disarm])
  useEffect(()=>{
    window.history.replaceState({...window.history.state,realmSpace:current.current},'')
    const pop=()=>{
      const next=readRoute()
      if(next.index===current.current.index&&next.space===current.current.space)return
      const dialog=document.querySelector<HTMLDialogElement>('dialog[open]')
      if(dialog && next.index!==current.current.index){
        window.history.go(current.current.index-next.index)
        dialog.requestClose()
        return
      }
      show(next)
    }
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||event.repeat||event.defaultPrevented||document.querySelector('dialog[open]'))return
      const space=current.current.space
      for(const entry of [...escapeHandlers].sort((a,b)=>b.layer-a.layer)){
        if(entry.space===space && entry.run(event)===true){event.preventDefault();disarm();return}
      }
      // The library closes its own objects first: leaving it takes a second press within 1.5 s.
      if(space!=='library'){navigate('hall');return}
      if(armed.current){navigate('hall');return}
      armed.current=true;setEscapeHint(true)
      hintTimer.current=window.setTimeout(disarm,1500)
    }
    window.addEventListener('popstate',pop)
    // Capture phase on `document`: after the shelf's window-level drag cancel,
    // but before the editor, which suppresses the native effect of Escape without using the key.
    document.addEventListener('keydown',escape,true)
    const listener='__TAURI_INTERNALS__' in window
      ? import('@tauri-apps/api/event').then(({listen})=>listen('realm-open-hall',()=>navigate('hall')))
      : null
    return ()=>{
      window.removeEventListener('popstate',pop);document.removeEventListener('keydown',escape,true)
      clearTimeout(hintTimer.current)
      void listener?.then(unlisten=>unlisten()).catch(()=>{})
    }
  },[show,navigate,disarm])
  return {space:route.space,visited,navigate,escapeHint}
}
