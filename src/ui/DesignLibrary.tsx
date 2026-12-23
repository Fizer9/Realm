import {useState} from 'react'
import type {Catalog} from '../domain/catalog'
import type {Appearance,Item} from '../domain/collection'
import {finishBook,sameFinish,type Finish} from '../domain/appearance'
import type {PersonalStyle,StyleAction} from '../domain/personalStyles'
import {useLibrary} from './library'
import {Binding} from './Binding'
import {locationOf} from './collectionLabels'

type Props={
  data:Catalog
  item?:Item
  draft:Appearance
  title:string
  apply:(finish:Finish)=>void
}

function MyStyles({draft,title,apply}:Props){
  const {styles}=useLibrary()
  const [snapshot,setSnapshot]=useState(()=>{
    try{return styles.load()}
    catch{return null}
  })
  const [action,setAction]=useState<StyleAction>()
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  if(!snapshot)return <p role="alert">Не удалось открыть стили на этом устройстве.</p>

  function start(next?:StyleAction){
    setError('')
    setMessage('')
    setAction(next)
  }
  function confirm(){
    if(!action||!snapshot)return
    try{
      setSnapshot(styles.apply(snapshot,action.kind==='save'?{...action,finish:draft}:action))
      start()
      setMessage(action.kind==='delete'?'Стиль удалён':'Стиль сохранён · '+action.name.trim())
    }catch(e){
      setError(e instanceof Error&&!(e instanceof DOMException)?e.message:'Не удалось сохранить стили на устройстве. Повторите попытку.')
    }
  }
  function actions(style:PersonalStyle){
    const source=style.name
    return <div className="style-tools">
      <button type="button" onClick={()=>start({kind:'rename',source,name:source})}>Переименовать</button>
      <button type="button" onClick={()=>start({kind:'duplicate',source,name:source.slice(0,50)+' (копия)'})}>Дублировать</button>
      <button type="button" onClick={()=>start({kind:'delete',source})}>Удалить</button>
    </div>
  }
  function editor(){
    if(!action)return null
    const deleting=action.kind==='delete'
    return <div className="style-editor">
      {deleting?<p>Удалить стиль «{action.source}»?</p>:
        <label>Название стиля
          <input autoFocus maxLength={60} value={action.name} onChange={e=>setAction({...action,name:e.target.value})}
            onKeyDown={e=>{
              if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();confirm()}
            }}/>
        </label>}
      {error&&<div role="alert">{error}</div>}
      <div className="style-tools">
        <button type="button" onClick={confirm}>{deleting?'Подтвердить удаление':'Сохранить стиль'}</button>
        <button type="button" onClick={()=>start()}>Закрыть</button>
      </div>
    </div>
  }
  return <>
    <div className="design-heading">
      <span>На этом устройстве</span>
      <button type="button" onClick={()=>start({kind:'save',name:'',finish:draft})}>＋ Новый стиль</button>
    </div>
    {action?.kind==='save'&&editor()}
    {message&&<small role="status">{message}</small>}
    {snapshot.styles.map(style=><div className="personal-style" key={style.name} role="group" aria-label={style.name}>
      <button type="button" aria-pressed={sameFinish(draft,style.finish)} onClick={()=>{start();apply(style.finish)}}>
        <Binding cover a={finishBook(draft,style.finish)} title={title}/>
        {style.name}
      </button>
      {action&&'source' in action&&action.source===style.name?editor():actions(style)}
    </div>)}
  </>
}

function CopyStyle({data,item,draft,title,apply}:Props){
  const [id,select]=useState('')
  const books=data.books.filter(book=>book.id!==item?.id&&book.place.appearance)
  const source=books.find(book=>book.id===id)?.place.appearance
  if(!books.length)return <small>Добавьте ещё одну книгу, чтобы скопировать её оформление.</small>
  return <div className="copy-style">
    <label>Книга-образец
      <select value={id} onChange={e=>select(e.target.value)}>
        <option value="">Выберите книгу</option>
        {books.map(b=><option key={b.id} value={b.id}>{b.title} · {locationOf(data,b)}</option>)}
      </select>
    </label>
    {source&&<button type="button" onClick={()=>apply(source)}>
      <Binding cover title={title} a={finishBook(draft,source)}/> Примерить оформление
    </button>}
  </div>
}

export function DesignLibrary(props:Props){
  const [panel,setPanel]=useState<'styles'|'copy'>()
  return <div className="design-library">
    <div className="style-tools">
      <button type="button" aria-expanded={panel==='styles'} onClick={()=>setPanel(panel==='styles'?undefined:'styles')}>Мои стили</button>
      <button type="button" aria-expanded={panel==='copy'} onClick={()=>setPanel(panel==='copy'?undefined:'copy')}>Из другой книги</button>
    </div>
    {panel==='styles'&&<MyStyles {...props}/>}
    {panel==='copy'&&<CopyStyle {...props}/>}
  </div>
}
