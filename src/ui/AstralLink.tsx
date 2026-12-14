import { useEffect, useState } from 'react'
import { library, problem, type Entry, type LinkStatus } from '../storage/client'

type Versions={id:string;date:string}[]
type Pair={local:Entry|null;remote:Entry|null}
export function AstralLink({page,changed,restore}:{page:string|undefined;changed:()=>Promise<void>;restore:(v:Entry)=>Promise<void>}) {
  const [status,setStatus]=useState<LinkStatus|null>(null)
  const [repo,setRepo]=useState(''),[token,setToken]=useState(''),[key,setKey]=useState('')
  const [encrypted,setEncrypted]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [online,setOnline]=useState(navigator.onLine)
  const [path,setPath]=useState(''),[pair,setPair]=useState<Pair|null>(null),[merged,setMerged]=useState('')
  const [versions,setVersions]=useState<Versions>([]),[past,setPast]=useState<Entry|null>(null)
  const credentials={repo,token,encrypted,key}
  const refresh=async()=>{const s=await library<LinkStatus>('status');setStatus(s);return s}
  useEffect(()=>{void refresh().then(s=>{setRepo(s.repo);setEncrypted(s.encrypted)}).catch(e=>setError(problem(e)))
    const update=()=>setOnline(navigator.onLine)
    window.addEventListener('online',update);window.addEventListener('offline',update)
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
  },[])
  async function action(f:()=>Promise<void>){setBusy(true);setError('');try{await f();await refresh()}catch(e){setError(problem(e))}finally{setBusy(false)}}
  return <section className="astral-link"><h3>Астральная связь</h3>
    <p>Локальные файлы <code>{status?.root}</code></p>
    <p>Ожидают передачи: {status?.pending ?? '…'} · Последняя синхронизация: {status?.lastSuccess ? new Date(status.lastSuccess).toLocaleString() : 'ещё не выполнялась'}</p>
    {!online && <p role="status">Нет подключения к сети. Локальная библиотека доступна.</p>}
    <fieldset disabled={busy}><label>Приватный репозиторий <input value={repo} placeholder="владелец/репозиторий" onChange={e=>setRepo(e.target.value)}/></label>
      <label>Токен GitHub <input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/></label>
      <label><input type="checkbox" checked={encrypted} disabled={status?.bound} onChange={e=>setEncrypted(e.target.checked)}/>Шифровать перед отправкой (AES-256-GCM)</label>
      {encrypted && <><label>Ключ Base64 <input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)}/></label>
        {!status?.bound && <button onClick={()=>void action(async()=>setKey(await library<string>('newKey')))}>Создать ключ</button>}
        <p>Сохраните ключ в менеджере паролей и перенесите его на второе устройство. Выделите содержимое поля для копирования. Без ключа расшифровать резервную копию невозможно.</p></>}
      <p>Режим закрепляется при подключении. Для другого режима нужен отдельный профиль и репозиторий. Открытые данные остаются в истории прежнего репозитория.</p>
      <button onClick={()=>void action(async()=>{await library('connect',credentials)})}>Проверить и подключить</button>
      <button disabled={!status?.bound} onClick={()=>void action(async()=>{await library('sync',credentials);setPair(null);await changed()})}>Синхронизировать</button>
      {!!status?.conflicts.length && <h4>Конфликты</h4>}
      {status?.conflicts.map(p=><button key={p} onClick={()=>void action(async()=>{const c=await library<Pair>('conflict',{path:p});setPair(c);setPath(p);setMerged(c.local?.body ?? c.remote?.body ?? '')})}>{p}</button>)}
      {pair && <div><p>{path}</p><div className="versions">{(['local','remote'] as const).map(side=><section key={side}><h4>{side==='local'?'На устройстве':'В GitHub'}</h4><pre>{pair[side]?.body ?? 'Удалено'}</pre></section>)}</div>
        {path.endsWith('.md') && <label>Объединённый текст <textarea value={merged} onChange={e=>setMerged(e.target.value)}/></label>}
        {Object.entries({local:'Оставить локальную',remote:'Оставить удалённую',...(path.endsWith('.md') ? {both:'Сохранить обе',merge:'Сохранить объединённую'}:{})}).map(([choice,label])=><button key={choice} onClick={()=>void action(async()=>{await library('resolve',{path,choice,body:merged});setPair(null);await changed()})}>{label}</button>)}
      </div>}
      {page && status?.bound && <button onClick={()=>void action(async()=>{setVersions(await library<Versions>('remoteHistory',{...credentials,id:page}));setPast(null)})}>История страницы в GitHub</button>}
      {versions.map(v=><button key={v.id} onClick={()=>void action(async()=>setPast(await library<Entry>('remoteVersion',{...credentials,id:page,commit:v.id})))}>{v.date} · {v.id.slice(0,7)}</button>)}
      {past && <><pre>{past.body}</pre><button onClick={()=>void action(async()=>{await restore(past);setPast(null)})}>Восстановить эту версию</button></>}
    </fieldset>{error && <p role="alert">{error}</p>}
  </section>
}

