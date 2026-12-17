import {library,problem,type Catalog,type Meta} from '../storage/client'
import {serialize} from '../storage/markdown'
import type {LibraryHandle} from './StoredLibrary'
import { useState,useEffect,type RefObject } from 'react'
import type { Room } from '../navigation/rooms'
const stars = [
  { name: 'Гримуар', x: 85, y: 114, detail: 'Вопросы о том, как устроена интеграция.' },
  { name: 'Наблюдение', x: 240, y: 46, detail: 'Описание того, что удалось увидеть при проверке.' },
  { name: 'Практика', x: 395, y: 102, detail: 'Результат, который можно воспроизвести.' },
]
export function RoomStudy({ room, value, update, active, open, libraryRef }: { libraryRef:RefObject<LibraryHandle|null>;active:boolean;open:(id:string)=>void;room: Exclude<Room, 'library'>; value: string; update: (value: string) => void }) {
  const [star, setStar] = useState(0)
  const [catalog,setCatalog]=useState<Catalog>()
  const [book,setBook]=useState(''),[title,setTitle]=useState('')
  const [saved,setSaved]=useState<Meta>(),[busy,setBusy]=useState(false)
  const [error,setError]=useState(''),[copied,setCopied]=useState(false)
  useEffect(()=>{
    if(!active)return
    let ignore=false
    const cached=libraryRef.current?.catalog
    void (cached?Promise.resolve(cached):library<Catalog>('list')).then(c=>{
      if(ignore)return
      setCatalog(c)
      const books=c.books.filter(b=>b.place.appearance?.form!=='volumes')
      setBook(id=>books.some(b=>b.id===id)?id:books[0]?.id??'')
    }).catch(e=>{if(!ignore)setError(problem(e))})
    return ()=>{ignore=true}
  },[active])
  async function save(){
    setBusy(true);setError('')
    try{
      const body=serialize({type:'doc',content:value.split('\n').map(text=>({type:'paragraph',content:text?[{type:'text',text}]:[]}))})
      const next=await library<Meta>('newPage',{book,title:title.trim()||value.trim().split('\n')[0].slice(0,80),body})
      libraryRef.current?.addPage(next)
      setSaved(next);setTitle('');update('');setCopied(false)
    }catch(e){setError(problem(e))}finally{setBusy(false)}
  }
  const connected=catalog?.pages.filter(p=>p.links?.some(id=>catalog.pages.some(target=>target.id===id)))??[]
  if (room === 'observatory') return <div className="study"><h3>Связанные страницы</h3>
    {error&&<p role="alert">{error}</p>}
    {connected.length?connected.map(p=><div className="connections" key={p.id}>
      <button onClick={()=>open(p.id)}>{p.title}</button> →
      {p.links?.map(id=>{const target=catalog?.pages.find(t=>t.id===id)
        return target&&<button key={id} onClick={()=>open(id)}>{target.title}</button>})}
    </div>):<p>Откройте гримуар в библиотеке и выберите «Настроить связи» в содержании. Здесь появятся связанные страницы.</p>}
    <h3>Пример созвездия</h3>
    <div className="star-map"><svg viewBox="0 0 480 170" aria-hidden="true">
      <path d="M85 114 L240 46 L395 102" fill="none" stroke="#b491be" strokeDasharray="3 5"/>
      {stars.map((s,i) => <g key={s.name} fill={star === i ? '#ffd898' : '#c18af4'}><circle cx={s.x} cy={s.y} r="16" opacity=".13"/><circle cx={s.x} cy={s.y} r="4"/></g>)}
    </svg>{stars.map((s,i) => <button key={s.name} aria-pressed={i === star} style={{ left: s.x / 4.8 + '%', top: s.y / 1.7 + '%' }} onClick={() => setStar(i)}>{s.name}</button>)}</div>
    <p>{stars[star].detail}</p></div>
  const forge = room === 'forge'
  return <div className="study"><span className="study-mark" aria-hidden="true">{forge ? '✦' : '♜'}</span>
    <label htmlFor={room+'-draft'}>{forge ? 'Какой результат хочешь создать?' : 'Что теперь получается делать самостоятельно?'}</label>
    <small className="session-note">Черновик исчезнет при перезагрузке. Сохраните его как страницу книги.</small>
    <textarea disabled={busy} id={room+'-draft'} value={value} onChange={e => {update(e.target.value);setCopied(false);setSaved(undefined)}} placeholder={forge ? 'Например, проверить одну интеграцию Moodle…' : 'Опиши навык и пример его применения…'}/>
    <div className="draft-options">
      {book?<><label>Книга<select disabled={busy} value={book} onChange={e=>setBook(e.target.value)}>
        {catalog?.books.filter(b=>b.place.appearance?.form!=='volumes').map(b=>{
          const shelf=catalog.shelves.find(s=>s.id===b.place.parent)
          const location=catalog.cases.find(c=>c.id===shelf?.place.parent)??catalog.books.find(i=>i.id===b.place.parent)
          return <option key={b.id} value={b.id}>{location?.title} / {b.title}</option>
        })}
      </select></label>
      <label>Название страницы<input maxLength={200} disabled={busy} value={title} placeholder="Первая строка черновика" onChange={e=>setTitle(e.target.value)}/></label>
      <button disabled={busy||!value.trim()} onClick={()=>void save()}>Сохранить в библиотеку</button></>:
      <button onClick={()=>open('')}>Создать книгу в библиотеке</button>}
      <button disabled={!value} onClick={async()=>{
        try{await navigator.clipboard.writeText(value);setCopied(true)}
        catch{const field=document.getElementById(room+'-draft') as HTMLTextAreaElement;field.select();setError('Скопируйте выделенный текст вручную.')}
      }}>{copied?'Скопировано':'Скопировать текст'}</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {saved&&<p role="status">Сохранено на устройстве. <button onClick={()=>open(saved.id)}>Открыть «{saved.title}»</button></p>}</div>
}
