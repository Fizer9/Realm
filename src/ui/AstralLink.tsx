import { useEffect, useState } from 'react'
import {useLibrary,useLibraryState,problem} from './library'
import {desktop} from '../system/windows'
import type {Credentials,Pair,Versions} from '../application/ports'
import type {Entry} from '../domain/catalog'

type Props={
  historyLabel:string
  titles:Map<string,string>
  page?:string
  changed:()=>Promise<void>
  synchronize:(credentials:Credentials,upgrade:boolean)=>Promise<void>
  restore:(v:Entry)=>Promise<void>
  session:Credentials|null
  setSession:(credentials:Credentials|null)=>void
  busy:boolean
  setWorking:(working:boolean)=>void
}
export function AstralLink({historyLabel,titles,page,changed,synchronize,restore,session,setSession,busy,setWorking}:Props) {
  const library=useLibrary()
  const {status}=useLibraryState()
  const [ready,setReady]=useState(false)
  const [repo,setRepo]=useState(''),[token,setToken]=useState(session?.token??''),[key,setKey]=useState(session?.key??'')
  const [auto,setAuto]=useState(!!session)
  const [showKey,setShowKey]=useState(false)
  const [upgrading,setUpgrading]=useState(false),[savedKey,setSavedKey]=useState(false)
  const [upgraded,setUpgraded]=useState(false)
  const [encrypted,setEncrypted]=useState(true),[error,setError]=useState('')
  const [online,setOnline]=useState(navigator.onLine)
  const [path,setPath]=useState(''),[pair,setPair]=useState<Pair|null>(null),[merged,setMerged]=useState('')
  const [versions,setVersions]=useState<Versions>([]),[past,setPast]=useState<Entry|null>(null)
  const credentials={repo:repo.trim(),token:token.trim(),encrypted,key:encrypted?key.trim():''}
  useEffect(()=>{
    void library.status().then(s=>{
      setRepo(s.repo??'')
      if(s.bound)setEncrypted(s.encrypted)
      setReady(true)
    }).catch(e=>setError(problem(e)))
    const update=()=>setOnline(navigator.onLine)
    window.addEventListener('online',update);window.addEventListener('offline',update)
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
  },[])
  async function action(f:()=>Promise<void>){
    setWorking(true);setError('')
    try{await f()}
    catch(e){setError(problem(e))}
    finally{setWorking(false)}
  }
  async function sync(){
    const next=upgrading?{...credentials,encrypted:true,key:key.trim()}:credentials
    await synchronize(next,upgrading)
    if(upgrading){
      setEncrypted(true);setUpgrading(false);setShowKey(false);setUpgraded(true)
      setVersions([]);setPast(null)
    }
    setSession(auto?next:null)
    setPair(null)
  }
  const localLines=new Set(pair?.local?.body?.split('\n'))
  const remoteLines=new Set(pair?.remote?.body?.split('\n'))
  const pathTitle=(p:string)=>titles.get(p.split('/').at(-1)?.split('.')[0]??'')
  return <section className="astral-link"><h3>Синхронизация · Астральная связь</h3>
    {desktop()?<p>Локальные файлы <code>{status?.root}</code></p>:<p>Книги доступны без сети в этом браузере. Очистка данных сайта удалит местную копию. Подключите GitHub для обмена с другими устройствами.</p>}
    <p>Ожидают передачи: {status?.pending ?? '…'} · Последняя синхронизация: {status?.lastSuccess ? new Date(status.lastSuccess).toLocaleString() : 'ещё не выполнялась'}</p>
    {!online && <p role="status">Нет подключения к сети. Локальная библиотека доступна.</p>}
    <fieldset disabled={busy||!ready}>
      <h4>1 · Репозиторий GitHub</h4>
      {!status?.bound&&<p>Нужен приватный репозиторий с первым коммитом. Для токена разрешите чтение и запись Contents в этом репозитории.</p>}
      <label>Приватный репозиторий <input autoCapitalize="none" spellCheck={false} value={repo} placeholder="владелец/репозиторий" onChange={e=>{setSession(null);setRepo(e.target.value)}}/></label>
      <label>Токен GitHub <input type="password" autoComplete="off" value={token} onChange={e=>{setSession(null);setToken(e.target.value)}}/></label>
      <h4>2 · Защита копии</h4>
      <label><input type="checkbox" checked={encrypted||upgrading} disabled={status?.bound} onChange={e=>setEncrypted(e.target.checked)}/>Шифровать перед отправкой (AES-256-GCM)</label>
      {status?.bound&&!encrypted&&!upgrading&&<button onClick={()=>{
        setSession(null);setUpgrading(true);setVersions([]);setPast(null);setError('')
      }}>Включить шифрование</button>}
      {upgrading&&<div className="encryption-info">
        <strong>Переход на шифрование</strong>
        <p>Realm зашифрует текущую библиотеку в GitHub и все новые изменения. Прежние версии останутся в истории GitHub без шифрования. Локальные книги останутся доступны.</p>
        <p>Если вы уже включили шифрование на другом устройстве, введите тот же ключ. Иначе создайте ключ и сохраните его в менеджере паролей.</p>
      </div>}
      {upgraded&&!busy&&<p role="status">Шифрование включено. На остальных устройствах используйте этот же ключ.</p>}
      {(encrypted||upgrading) && <><label>Ключ Base64 <input type={showKey?'text':'password'} spellCheck={false} autoCapitalize="none" autoComplete="off" value={key} onChange={e=>{setSession(null);setSavedKey(false);setKey(e.target.value)}}/></label>
        {(!status?.bound||upgrading)&&!key && <button onClick={()=>void action(async()=>setKey(await library.newKey()))}>Создать ключ</button>}
        {key&&<button type="button" onClick={()=>setShowKey(!showKey)}>{showKey?'Скрыть ключ':'Показать ключ'}</button>}
        {upgrading?<label><input type="checkbox" disabled={!key.trim()} checked={savedKey} onChange={e=>setSavedKey(e.target.checked)}/>Ключ сохранён. Я понимаю, что без него расшифровать копию в GitHub невозможно.</label>:
          <p>Если библиотека уже в GitHub, введите тот же ключ. Для новой библиотеки создайте ключ один раз и сохраните его в менеджере паролей. Без него расшифровать копию невозможно.</p>}</>}
      {!status?.bound&&<p>После подключения можно включить шифрование. Отключить его или сменить ключ нельзя.</p>}
      <h4>3 · Передача изменений</h4>
      <p>После перезапуска введите токен{encrypted||upgrading?' и ключ':''} снова.</p>
      <label><input type="checkbox" checked={auto} onChange={e=>{setAuto(e.target.checked);if(!e.target.checked)setSession(null)}}/>Автосинхронизация до закрытия приложения или перезагрузки страницы</label>
      {auto&&<p>{session?'Автосинхронизация включена.':'Автосинхронизация начнётся после успешной синхронизации.'} Токен и ключ останутся в памяти до конца сеанса.</p>}
      {!status?.bound&&<button disabled={!online} onClick={()=>void action(async()=>{await library.connect(credentials);setShowKey(false);await changed()})}>Проверить и подключить</button>}
      <button className="primary" disabled={!status?.bound||!online||(upgrading&&(!savedKey||!token.trim()))} onClick={()=>void action(sync)}>{upgrading?'Зашифровать и синхронизировать':'Синхронизировать'}</button>
      {busy&&!upgrading&&<p role="status">Идёт обмен с GitHub…</p>}
      {upgrading&&busy&&savedKey&&<p role="status">Проверяем файлы и синхронизируем библиотеку. Оставьте приложение открытым.</p>}
      {upgrading&&error&&<p>Если передача прервалась, повторите её с тем же ключом.</p>}
      {upgrading&&<button onClick={()=>{setUpgrading(false);setKey('');setShowKey(false);setSavedKey(false);setError('')}}>Отмена</button>}
      {!!status?.conflicts.length && <h4>Конфликты</h4>}
      {status?.conflicts.map(p=><button key={p} onClick={()=>void action(async()=>{const c=await library.conflict({path:p});setPair(c);setPath(p);setMerged(c.local?.body ?? c.remote?.body ?? '')})}>{pathTitle(p)&&<strong>{pathTitle(p)}<br/></strong>}<small>{p}</small></button>)}
      {pair && <div><p>{path}</p><div className="versions">{(['local','remote'] as const).map(side=><section key={side}><h4>{side==='local'?'На устройстве':'В GitHub'}</h4><strong>{pair[side]?.meta?.title}</strong><pre>{pair[side]?.body?.split('\n').map((line,i)=><span key={i} className={(side==='local'?remoteLines:localLines).has(line)?'':'changed-line'}>{line}{'\n'}</span>)??'Удалено'}</pre></section>)}</div>
        <p>Выделены строки, которых нет в другой версии. При выборе одной версии она заменит другую. После решения повторите синхронизацию.</p>
        {path.endsWith('.md') && <label>Объединённый текст <textarea value={merged} onChange={e=>setMerged(e.target.value)}/></label>}
        {Object.entries({local:'Оставить локальную',remote:'Оставить версию из GitHub',...(path.endsWith('.md') ? {both:'Сохранить обе',merge:'Сохранить объединённую'}:{})}).map(([choice,label])=><button key={choice} onClick={()=>void action(async()=>{await library.resolve({path,choice,body:merged});setPair(null);await changed()})}>{label}</button>)}
      </div>}
      {page && status?.bound && !upgrading && <button onClick={()=>void action(async()=>{setVersions(await library.remoteHistory({...credentials,id:page}));setPast(null)})}>{historyLabel}</button>}
      {page && versions.map(v=><button key={v.id} onClick={()=>void action(async()=>setPast(await library.remoteVersion({...credentials,id:page,commit:v.id})))}>{v.date} · {v.id.slice(0,7)}</button>)}
      {past && <><pre>{past.body}</pre><button onClick={()=>void action(async()=>{await restore(past);setPast(null);await library.status()})}>Восстановить эту версию</button></>}
    </fieldset>{error && <p role="alert">{error}</p>}
  </section>
}

