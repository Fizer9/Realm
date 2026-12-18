import { useState } from 'react'
import {desktop} from '../system/windows'
import {useReducedMotion} from '../effects/useReducedMotion'
import { openCompanion, activateHall, closeSpirit, dragSpirit, sizeSpirit } from '../system/windows'

export function Elemental() {
  const reduced=useReducedMotion()
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = (f: () => Promise<unknown>) => { void f().catch(() => setError('Действие окна недоступно')) }
  async function toggle() {
    if (busy) return
    setBusy(true)
    try { await sizeSpirit(!expanded); setExpanded(!expanded) }
    catch { setError('Размер окна недоступен') }
    finally { setBusy(false) }
  }
  return <main data-reduced={reduced} className={'spirit ' + (expanded ? 'expanded' : '')}>
    <div className="spirit-top"><button className="fire-body" disabled={busy} onClick={toggle} aria-label={expanded ? 'Свернуть спутника' : 'Раскрыть спутника'}>
      <FireBody/></button>
      <div className="spirit-tools"><button aria-label="Закрыть спутника" onClick={() => run(closeSpirit)}>×</button>
      <button aria-label="Переместить спутника" title="Перетащить" onPointerDown={e => { if (e.button === 0) run(dragSpirit) }}>⠿</button></div></div>
    {expanded && <><strong>Огненный элементаль</strong><button onClick={() => run(activateHall)}>Открыть центральный зал</button></>}
    {error && <small role="alert">{error}</small>}
  </main>
}

function FireBody(){return <svg viewBox="0 0 80 90" aria-hidden="true"><defs><linearGradient id="fire" x2=".25" y2="1"><stop stopColor="#ffe5a1"/><stop offset=".55" stopColor="#ff9a52"/><stop offset="1" stopColor="#a92d34"/></linearGradient></defs>
      <path className="elemental-flame" d="M42 4 Q50 25 65 32 Q67 22 64 19 Q85 45 65 70 Q54 85 34 79 Q6 73 13 49 Q16 36 25 27 Q20 46 30 44 Q47 25 42 4Z" fill="url(#fire)"/>
      <path d="M40 39 Q44 51 54 56 Q60 76 40 77 Q24 74 26 62 Q29 54 40 39Z" fill="#ffdc88"/>
      <g fill="#593143"><circle cx="34" cy="62" r="2.2"/><circle cx="47" cy="61" r="2.2"/></g></svg>}

export function CompanionSpace(){
  const [error,setError]=useState('')
  return <div className="companion-space"><div className="fire-body"><FireBody/></div>
    <h2>Огненный элементаль</h2>
    {desktop()?<button onClick={()=>{setError('');void openCompanion().catch(e=>setError(String(e.message??e)))}}>Открыть поверх окон</button>:<p>В приложении для Windows спутник может оставаться поверх других окон.</p>}
    {error&&<p role="status">{error}</p>}</div>
}
