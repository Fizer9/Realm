import { useState } from 'react'
import type { Room } from '../navigation/rooms'
const stars = [
  { name: 'Гримуар', x: 85, y: 114, detail: 'Вопросы о том, как устроена интеграция.' },
  { name: 'Наблюдение', x: 240, y: 46, detail: 'Описание того, что удалось увидеть при проверке.' },
  { name: 'Практика', x: 395, y: 102, detail: 'Результат, который можно воспроизвести.' },
]
export function RoomStudy({ room, value, update }: { room: Exclude<Room, 'library'>; value: string; update: (value: string) => void }) {
  const [star, setStar] = useState(0)
  if (room === 'observatory') return <div className="study"><h3>Созвездие знаний</h3>
    <div className="star-map"><svg viewBox="0 0 480 170" aria-hidden="true">
      <path d="M85 114 L240 46 L395 102" fill="none" stroke="#b491be" strokeDasharray="3 5"/>
      {stars.map((s,i) => <g key={s.name} fill={star === i ? '#ffd898' : '#c18af4'}><circle cx={s.x} cy={s.y} r="16" opacity=".13"/><circle cx={s.x} cy={s.y} r="4"/></g>)}
    </svg>{stars.map((s,i) => <button key={s.name} aria-pressed={i === star} style={{ left: s.x / 4.8 + '%', top: s.y / 1.7 + '%' }} onClick={() => setStar(i)}>{s.name}</button>)}</div>
    <p>{stars[star].detail}</p></div>
  const forge = room === 'forge'
  return <div className="study"><span className="study-mark" aria-hidden="true">{forge ? '✦' : '♜'}</span>
    <label htmlFor={room+'-draft'}>{forge ? 'Какой результат хочешь создать?' : 'Что теперь получается делать самостоятельно?'}</label>
    <textarea id={room+'-draft'} value={value} onChange={e => update(e.target.value)} placeholder={forge ? 'Например, проверить одну интеграцию Moodle…' : 'Опиши навык и пример его применения…'}/>
    <small className="session-note">Демонстрационный черновик на время сеанса.</small></div>
}
