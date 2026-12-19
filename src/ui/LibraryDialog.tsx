import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {defaults,ordered,type Item,type Kind,type Appearance} from '../domain/collection'
import {elements,forms,heightNames,materials,sizes,shelfLabel,styles} from './collectionLabels'
import {groups,occupied,type Catalog} from '../domain/catalog'
import type {Change,Destination} from '../application/library'
import {problem} from './library'
import {Binding} from './Binding'

export type DialogAnchor={trigger:HTMLElement;point?:{x:number;y:number}}
export function LibraryDialog({title,onClose,children,anchor}:{title:string;onClose:()=>void;children:ReactNode;anchor?:DialogAnchor}){
  const ref=useRef<HTMLDialogElement>(null)
  const dismissed=useRef(false)
  const buttons=()=>Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('.object-menu button:not(:disabled)')??[])
  useLayoutEffect(()=>{
    const el=ref.current!
    el.showModal()
    el.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    if(!anchor)return ()=>el.close()
    const place=()=>{
      const trigger=anchor.trigger.getBoundingClientRect()
      const {x,y}=anchor.point??{x:trigger.left,y:trigger.bottom}
      const {width,height}=el.getBoundingClientRect()
      const right=document.documentElement.clientWidth-4,bottom=document.documentElement.clientHeight-4
      el.style.left=Math.max(4,Math.min(x+width<=right?x:x-width,right-width))+'px'
      el.style.top=Math.max(4,Math.min(y+height<=bottom?y:y-height,bottom-height))+'px'
    }
    place();buttons()[0]?.focus()
    window.addEventListener('resize',place)
    return ()=>{
      window.removeEventListener('resize',place);el.close()
      if(dismissed.current)anchor.trigger.focus({preventScroll:true})
    }
  },[anchor])
  function dismiss(){dismissed.current=true;onClose()}
  return <dialog ref={ref} className={anchor?'library-dialog anchored-dialog':'library-dialog'} aria-label={title}
    onCancel={e=>{e.preventDefault();e.stopPropagation();dismiss()}}
    onClick={e=>{if(anchor&&e.target===e.currentTarget){
      const rect=e.currentTarget.getBoundingClientRect()
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dismiss()
    }}}
    onKeyDown={e=>{
      if(!anchor||(e.key!=='ArrowDown'&&e.key!=='ArrowUp'))return
      const items=buttons(),index=items.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault()
      const next=index<0?(e.key==='ArrowDown'?0:items.length-1):(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
      items[next]?.focus()
    }}>
    <header><h3>{title}</h3><button aria-label="Закрыть диалог" onClick={dismiss}>×</button></header><div className="dialog-body">{children}</div></dialog>
}
const options=(values:Record<string,string>)=>Object.entries(values).map(([key,name])=><option key={key} value={key}>{name}</option>)
export type DialogState={kind:Kind;item?:Item;parent:string|null;volume?:boolean;mode?:'move'|'delete'|'clearTitle'}
export type Submission = (Change & {open:boolean}) | {move:Destination}
export function ObjectDialog({data,dialog,words,commit,close}:{data:Catalog;dialog:DialogState;words:number;commit:(change:Submission)=>Promise<void>;close:()=>void}){
  const {kind,item,mode}=dialog
  const volume=dialog.volume || item?.place.appearance?.form==='volume'
  const [number,setNumber]=useState(item?.place.volumeNumber??(Math.max(0,...ordered(data.books,dialog.parent).map(v=>v.place.volumeNumber??0))+1))
  const [size,setSize]=useState(item?.place.size??'regular')
  const [name,setName]=useState(item?.title??''),[parent,setParent]=useState(dialog.parent??'')
  const [before,setBefore]=useState(''),[a,setA]=useState(item?.place.appearance??{...(volume?data.books.find(b=>b.id===dialog.parent)?.place.appearance:undefined)??defaults,form:volume?'volume' as const:'book' as const})
  const [theme,setTheme]=useState(item?.place.theme??'walnut'),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [open,setOpen]=useState(true)
  function update<K extends keyof Appearance>(key:K,value:Appearance[K]){setA(v=>({...v,[key]:value}))}
  const collection=data[groups[kind]]
  const containers=kind==='shelf'?data.cases:data.shelves
  const siblings=ordered(collection,parent||null).filter(i=>i.id!==item?.id)
  const objectName=item&&kind==='shelf'?shelfLabel(item,data.shelves):name
  const heading=mode==='clearTitle'?'Удалить название полки':mode==='move'?'Переместить «'+objectName+'»':mode==='delete'?'Удалить «'+objectName+'»':kind==='book'?(volume?(item?'Настройки тома':'Новый том'):item?'Оформление книги':'Новая книга'):kind==='case'?(item?'Оформление шкафа':'Новый шкаф'):(item?'Настройка полки':'Новая полка')
  const blocked=mode==='delete'&&!!item&&occupied(data,kind,item.id)
  function submission():Submission{
    const destination=parent||null
    if(mode==='move')return {move:{parent:destination,before}}
    return {
      title:mode==='clearTitle'?'':name.trim(),
      place:{
        parent:destination,order:item?.place.order??'8',
        ...(kind==='book'?{appearance:a}:{}),
        ...(kind==='case'?{theme,size}:{}),
        ...(volume?{volumeNumber:number}:{})
      },
      remove:mode==='delete',open:!item&&kind==='book'&&open
    }
  }
  return <LibraryDialog title={heading} onClose={()=>{if(!busy)close()}}><form onSubmit={async e=>{
    e.preventDefault();setBusy(true);setError('')
    try{await commit(submission());close()}
    catch(err){setError(problem(err))}finally{setBusy(false)}
  }}><fieldset disabled={busy}>
    {mode==='clearTitle'?<p>Снять табличку «{name}» с полки?</p>:mode==='delete'?<p>{blocked?'Сначала переместите содержимое через меню полки или книги. После этого предмет можно удалить.':'Удалить пустой предмет из библиотеки?'}</p>:<>
    {mode!=='move' && <label>Название<input autoFocus required={kind!=='shelf'} maxLength={250} value={name} onChange={e=>setName(e.target.value)}/></label>}
    {!volume && kind!=='case' && (!item||mode==='move') && <label>Место размещения<select aria-label="Место размещения" required value={parent} onChange={e=>{setParent(e.target.value);setBefore('')}}>{!parent && <option value="">Выберите место</option>}{containers.map(i=><option key={i.id} value={i.id}>{kind==='book'?(data.cases.find(c=>c.id===i.place.parent)?.title??'')+' / ':''}{kind==='book'?shelfLabel(i,data.shelves):i.title}</option>)}</select></label>}
    {mode==='move' && <label>Положение<select aria-label="Положение" value={before} onChange={e=>setBefore(e.target.value)}><option value="">В конец</option>{siblings.map(i=><option key={i.id} value={i.id}>Перед «{kind==='shelf'?shelfLabel(i,data.shelves):i.title}»</option>)}</select></label>}
    {!mode&&kind==='case' && <label>Размер шкафа<select value={size} onChange={e=>setSize(e.target.value as typeof size)}>{options(sizes)}</select></label>}
    {!mode&&kind==='case' && <div className="case-sample" data-theme={theme} aria-hidden="true">
      <div className="case-crown"><h3>{name.trim()||materials[theme]}</h3></div>
    </div>}
    {!mode&&kind==='case' && <label>Материал<select aria-label="Материал" value={theme} onChange={e=>setTheme(e.target.value as typeof theme)}>{options(materials)}</select></label>}
    {!mode&&kind==='book' && <>
    {volume?<label>Номер тома<input required type="number" min="1" max="4294967295" value={number||''} onChange={e=>setNumber(e.target.valueAsNumber)}/></label>:<label>Форма<select disabled={item?.place.appearance?.form==='volumes'} aria-label="Форма" value={a.form} onChange={e=>update('form',e.target.value as typeof a.form)}>{options(Object.fromEntries(Object.entries(forms).filter(([key])=>key!=='volume')))}</select></label>}
    {!item&&<small className="form-hint">{{book:'Книга со страницами по порядку',grimoire:'Разделы и связи между записями',scroll:'Одна длинная запись',volumes:'Собрание с отдельными томами',volume:'Часть собрания'}[a.form]}</small>}
    {(item || name) && <div className="binding-preview"><Binding a={a} title={name} words={words}/><Binding a={a} title={name} cover/></div>}
    <details open={!!item}><summary>Переплёт и размеры</summary><div className="appearance-grid">
    <label>Высота<select aria-label="Высота" value={a.height} onChange={e=>update('height',e.target.value as typeof a.height)}>{options(heightNames)}</select></label>
    <label>Толщина<select aria-label="Толщина" value={a.thickness} onChange={e=>update('thickness',e.target.value as typeof a.thickness)}><option value="auto">По объёму текста</option><option value="manual">Вручную</option></select></label>
    {a.thickness==='manual'&&<label>Ширина · {a.manualWidth} px<input type="range" min="16" max="80" value={a.manualWidth} onChange={e=>update('manualWidth',Number(e.target.value))}/></label>}
    <label>Переплёт<input type="color" value={a.binding} onChange={e=>update('binding',e.target.value)}/></label>
    <label>Украшения<input type="color" value={a.trim} onChange={e=>update('trim',e.target.value)}/></label>
    <label>Корешок<select aria-label="Корешок" value={a.style} onChange={e=>update('style',e.target.value as typeof a.style)}>{options(styles)}</select></label>
    <label>Символ<select aria-label="Символ" value={a.symbol} onChange={e=>update('symbol',e.target.value)}>{['✧','☾','❧','✦','◇','☼',''].map(s=><option value={s} key={s}>{s||'Без символа'}</option>)}</select></label>
    <label>Стихия<select aria-label="Стихия" value={a.element} onChange={e=>update('element',e.target.value as typeof a.element)}>{options(elements)}</select></label>
    <label>Описание<input value={a.description} onChange={e=>update('description',e.target.value)}/></label></div></details>
    {!item&&<label><input type="checkbox" checked={open} onChange={e=>setOpen(e.target.checked)}/> Сразу открыть</label>}</>}</>}
    {error&&<p role="alert">{error}</p>}
    <footer><button type="button" onClick={close}>Отмена</button><button className="primary" disabled={blocked}>{mode==='clearTitle'?'Удалить название':mode==='delete'?'Удалить':mode==='move'?'Переместить':item?'Сохранить':'Создать'}</button></footer>
    </fieldset></form></LibraryDialog>
}


type MenuProps={
  subject:{kind:Kind;item:Item};label:string;anchor:DialogAnchor
  close:()=>void;open:()=>void;addShelf:()=>void;discard:()=>void
  edit:(mode?:DialogState['mode'])=>void
}
export function ObjectMenu({subject:menu,label,anchor,close,open,addShelf,discard,edit}:MenuProps){
  const bookMenu=menu.item.place.appearance?.form
  return <LibraryDialog title={label} anchor={anchor} onClose={close}><div className="object-menu">
      {menu.kind==='book'&&<button onClick={open}>Открыть</button>}
      <div className="menu-group">
      {menu.kind==='case'&&<button onClick={addShelf}>Добавить полку</button>}
      <button onClick={()=>edit()}>{menu.kind==='book'?(bookMenu==='volumes'?'Оформление собрания':bookMenu==='volume'?'Оформление тома':'Оформление книги'):menu.kind==='shelf'?(menu.item.title?'Изменить название':'Добавить название'):'Название и оформление'}</button>
      </div>
      <div className="menu-group"><button onClick={()=>edit('move')}>Переместить</button></div>
      {menu.kind==='book'&&bookMenu!=='volumes'&&<div className="menu-group menu-danger">
        <button onClick={discard}>Удалить книгу…</button>
      </div>}
      {menu.kind!=='book'&&<div className="menu-group menu-danger">
        {menu.kind==='shelf'&&menu.item.title&&<button onClick={()=>edit('clearTitle')}>Удалить название</button>}
        <button onClick={()=>edit('delete')}>Удалить</button>
      </div>}</div></LibraryDialog>
}
