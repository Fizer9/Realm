import {useEffect,useEffectEvent,useState} from 'react'
import type {Credentials} from '../application/ports'
import type {DraftQueue} from '../application/drafts'
import {desktop} from '../system/windows'
import {useLibrary,useLibraryState,problem} from './library'

type Options={
  active:boolean;link:boolean;busy:boolean;drafts:DraftQueue
  prepareRefresh:()=>()=>Promise<void>
}
export function useLibrarySync({active,link,busy,drafts,prepareRefresh}:Options){
  const library=useLibrary()
  const {status,changed:pending}=useLibraryState()
  const [session,setSession]=useState<Credentials|null>(null)
  const [syncing,setSyncing]=useState(false)
  const [syncError,setSyncError]=useState('')
  const local=desktop()?'Локально':'На устройстве'
  const linkLabel=status?.conflicts.length?'Конфликт':!status?.bound?local:
    pending||status.pending||!status.lastSuccess?'Ожидает отправки':'Синхронизировано'

  async function changed(refresh=prepareRefresh()){
    await refresh()
    setSyncError('')
  }

  async function synchronize(credentials:Credentials,upgrade=false){
    const refresh=prepareRefresh()
    if(upgrade)await library.enableEncryption(credentials)
    else await library.sync(credentials)
    await changed(refresh)
  }
  const autoSync=useEffectEvent(async()=>{
    if(!session||link||!navigator.onLine||document.hidden||drafts.failure)return
    if(busy||syncing||drafts.saving||drafts.pending||document.querySelector('dialog[open]'))return 'retry'
    setSyncing(true)
    try{
      await synchronize(session)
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
  return {session,setSession,syncing,setSyncing,syncError,linkLabel,synchronize,changed}
}
