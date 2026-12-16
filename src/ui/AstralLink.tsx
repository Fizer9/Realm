import { useEffect, useState } from 'react'
import { desktop, library, problem, type Credentials, type Entry, type LinkStatus } from '../storage/client'

type Versions={id:string;date:string}[]
type Pair={local:Entry|null;remote:Entry|null}
type Props={
  page?:string
  changed:()=>Promise<void>
  restore:(v:Entry)=>Promise<void>
  session:Credentials|null
  setSession:(credentials:Credentials|null)=>void
  setWorking:(working:boolean)=>void
}
export function AstralLink({page,changed,restore,session,setSession,setWorking}:Props) {
  const [status,setStatus]=useState<LinkStatus|null>(null)
  const [repo,setRepo]=useState(''),[token,setToken]=useState(session?.token??''),[key,setKey]=useState(session?.key??'')
  const [auto,setAuto]=useState(!!session)
  const [showKey,setShowKey]=useState(false)
  const [encrypted,setEncrypted]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [online,setOnline]=useState(navigator.onLine)
  const [path,setPath]=useState(''),[pair,setPair]=useState<Pair|null>(null),[merged,setMerged]=useState('')
  const [versions,setVersions]=useState<Versions>([]),[past,setPast]=useState<Entry|null>(null)
  const credentials={repo:repo.trim(),token:token.trim(),encrypted,key:encrypted?key.trim():''}
  const refresh=async()=>{const s=await library<LinkStatus>('status');setStatus(s);return s}
  useEffect(()=>{void refresh().then(s=>{setRepo(s.repo??'');if(s.bound)setEncrypted(s.encrypted)}).catch(e=>setError(problem(e)))
    const update=()=>setOnline(navigator.onLine)
    window.addEventListener('online',update);window.addEventListener('offline',update)
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
  },[])
  async function action(f:()=>Promise<void>){
    setBusy(true);setWorking(true);setError('')
    try{await f();await refresh()}
    catch(e){setError(problem(e))}
    finally{setBusy(false);setWorking(false)}
  }
  async function sync(){
    await library('sync',credentials)
    setSession(auto?credentials:null)
    setPair(null)
    await changed()
  }
  return <section className="astral-link"><h3>Астральная связь</h3>
    {desktop()?<p>Локальные файлы <code>{status?.root}</code></p>:<p>Библиотека хранится в этом браузере. Для обмена с компьютером подключите тот же приватный репозиторий и выберите тот же режим шифрования.</p>}
    <p>Ожидают передачи: {status?.pending ?? '…'} · Последняя синхронизация: {status?.lastSuccess ? new Date(status.lastSuccess).toLocaleString() : 'ещё не выполнялась'}</p>
    {!online && <p role="status">Нет подключения к сети. Локальная библиотека доступна.</p>}
    <fieldset disabled={busy||!status}><label>Приватный репозиторий <input autoCapitalize="none" spellCheck={false} value={repo} placeholder="владелец/репозиторий" onChange={e=>{setSession(null);setRepo(e.target.value)}}/></label>
      <label>Токен GitHub <input type="password" autoComplete="off" value={token} onChange={e=>{setSession(null);setToken(e.target.value)}}/></label>
      <label><input type="checkbox" checked={encrypted} disabled={status?.bound} onChange={e=>setEncrypted(e.target.checked)}/>Шифровать перед отправкой (AES-256-GCM)</label>
      {encrypted && <><label>Ключ Base64 <input type={showKey?'text':'password'} spellCheck={false} autoCapitalize="none" autoComplete="off" value={key} onChange={e=>{setSession(null);setKey(e.target.value)}}/></label>
        {!status?.bound&&!key && <button onClick={()=>void action(async()=>setKey(await library<string>('newKey')))}>Создать ключ</button>}
        {key&&<button type="button" onClick={()=>setShowKey(!showKey)}>{showKey?'Скрыть ключ':'Показать ключ'}</button>}
        <p>Создайте ключ один раз и сохраните его в менеджере паролей. Для синхронизации на втором устройстве понадобится тот же ключ. Без него расшифровать копию невозможно.</p></>}
      {!status?.bound&&<p>Репозиторий и режим шифрования закрепляются при подключении.</p>}
      <label><input type="checkbox" checked={auto} onChange={e=>{setAuto(e.target.checked);if(!e.target.checked)setSession(null)}}/>Автосинхронизация до закрытия приложения или перезагрузки страницы</label>
      {auto&&<p>{session?'Автосинхронизация включена.':'Для запуска нажмите «Синхронизировать».'} Токен и ключ останутся в памяти до конца сеанса.</p>}
      {!status?.bound&&<button disabled={!online} onClick={()=>void action(async()=>{await library('connect',credentials);setShowKey(false)})}>Проверить и подключить</button>}
      <button className="primary" disabled={!status?.bound||!online} onClick={()=>void action(sync)}>Синхронизировать</button>
      {!!status?.conflicts.length && <h4>Конфликты</h4>}
      {status?.conflicts.map(p=><button key={p} onClick={()=>void action(async()=>{const c=await library<Pair>('conflict',{path:p});setPair(c);setPath(p);setMerged(c.local?.body ?? c.remote?.body ?? '')})}>{p}</button>)}
      {pair && <div><p>{path}</p><div className="versions">{(['local','remote'] as const).map(side=><section key={side}><h4>{side==='local'?'На устройстве':'В GitHub'}</h4><strong>{pair[side]?.meta?.title}</strong><pre>{pair[side]?.body ?? 'Удалено'}</pre></section>)}</div>
        {path.endsWith('.md') && <label>Объединённый текст <textarea value={merged} onChange={e=>setMerged(e.target.value)}/></label>}
        {Object.entries({local:'Оставить локальную',remote:'Оставить удалённую',...(path.endsWith('.md') ? {both:'Сохранить обе',merge:'Сохранить объединённую'}:{})}).map(([choice,label])=><button key={choice} onClick={()=>void action(async()=>{await library('resolve',{path,choice,body:merged});setPair(null);await changed()})}>{label}</button>)}
      </div>}
      {page && status?.bound && <button onClick={()=>void action(async()=>{setVersions(await library<Versions>('remoteHistory',{...credentials,id:page}));setPast(null)})}>История страницы в GitHub</button>}
      {versions.map(v=><button key={v.id} onClick={()=>void action(async()=>setPast(await library<Entry>('remoteVersion',{...credentials,id:page,commit:v.id})))}>{v.date} · {v.id.slice(0,7)}</button>)}
      {past && <><pre>{past.body}</pre><button onClick={()=>void action(async()=>{await restore(past);setPast(null)})}>Восстановить эту версию</button></>}
    </fieldset>{error && <p role="alert">{error}</p>}
  </section>
}

