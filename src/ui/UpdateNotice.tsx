import { useEffect, useState } from 'react'

export function UpdateNotice({prepare}:{prepare:()=>Promise<boolean>}) {
  const [available,setAvailable] = useState('')
  const [dismissed,setDismissed] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')

  useEffect(()=>{
    const current = document.querySelector<HTMLMetaElement>('meta[name="realm-version"]')?.content
    if (!current || !('serviceWorker' in navigator)) return
    const workers = navigator.serviceWorker
    let registration:ServiceWorkerRegistration|undefined
    let disposed = false
    const compare = () => workers.controller?.postMessage('realm:version')
    const receive = (event:MessageEvent) => {
      if (event.source !== workers.controller || event.data?.type !== 'realm:version') return
      const version = event.data.version
      setAvailable(version === current ? '' : version)
    }
    const check = async () => {
      if (document.hidden || !navigator.onLine) return
      try {
        registration ??= await workers.register(import.meta.env.BASE_URL+'sw.js',{updateViaCache:'none'})
        if (registration.active && !registration.installing) await registration.update()
        if (!disposed) compare()
      } catch {
        // A failed check leaves the current offline copy usable. Retry on return.
      }
    }
    workers.addEventListener('controllerchange',compare)
    workers.addEventListener('message',receive)
    window.addEventListener('online',check)
    document.addEventListener('visibilitychange',check)
    const timer = window.setInterval(check,60*60*1000)
    compare()
    void check()
    return ()=>{
      disposed = true
      workers.removeEventListener('controllerchange',compare)
      workers.removeEventListener('message',receive)
      window.removeEventListener('online',check)
      document.removeEventListener('visibilitychange',check)
      window.clearInterval(timer)
    }
  },[])

  if (!available || available === dismissed) return null
  async function apply(){
    setBusy(true)
    setError('')
    try {
      if (await prepare()) window.location.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось обновить приложение.')
    } finally {
      setBusy(false)
    }
  }
  return <aside className="update-notice" aria-label="Обновление приложения">
    <div role="status"><span aria-hidden="true">✧ </span>Доступна новая версия приложения</div>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy} onClick={apply}>{busy?'Сохранение…':'Обновить сейчас'}</button>
    <button disabled={busy} onClick={()=>{setDismissed(available);setError('')}}>Позже</button>
  </aside>
}
