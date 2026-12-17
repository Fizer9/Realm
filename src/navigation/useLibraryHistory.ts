import {useEffect,useLayoutEffect,useRef,useEffectEvent} from 'react'

type Panel={group:string;book:string;page?:string;link:boolean}
const depth=(v:Panel)=>Number(!!v.group)+Number(!!v.book)+Number(v.link)
const session=crypto.randomUUID()
const root:Panel={group:'',book:'',link:false}

// Panels share the room's history index. Only IDs go into browser history.
// Page changes replace the current book entry to keep Back useful for readers.
export function useLibraryHistory(active:boolean,view:Panel,restore:(next:Panel)=>Promise<boolean>){
  const applying=useRef(false)
  const previous=useRef<Panel>(root)
  const pop=useEffectEvent(async()=>{
    if(!active||window.history.state?.realmSpace?.space!=='library'||applying.current)return
    const target:Panel=window.history.state.panelSession===session?window.history.state.libraryPanel??root:root
    const delta=depth(previous.current)-depth(target)
    if(!delta&&target.book===view.book&&target.group===view.group)return
    const dialog=document.querySelector<HTMLDialogElement>('dialog[open]')
    if(dialog){
      if(delta)window.history.go(delta)
      dialog.requestClose()
      return
    }
    applying.current=true
    try{
      if(await restore(target))previous.current=target
      else if(delta)window.history.go(delta)
    }finally{applying.current=false}
  })
  useEffect(()=>{
    const listener=()=>void pop()
    window.addEventListener('popstate',listener)
    return ()=>window.removeEventListener('popstate',listener)
  },[])
  useLayoutEffect(()=>{
    const history=window.history
    if(!active||applying.current||history.state?.realmSpace?.space!=='library')return
    const current:Panel=history.state.panelSession===session?history.state.libraryPanel??root:root
    const delta=depth(view)-depth(current)
    previous.current=view
    if(delta<0){
      history.go(delta)
      return
    }
    const write=(panel:Panel)=>history.pushState({...history.state,panelSession:session,libraryPanel:panel},'')
    if(delta>0){
      if(!depth(current)&&view.group&&view.book)write({...root,group:view.group})
      if(!current.book&&view.book&&view.link)write({...view,link:false})
      write(view)
    }else history.replaceState({...history.state,panelSession:session,libraryPanel:view},'')
  },[active,view.group,view.book,view.page,view.link])
}
