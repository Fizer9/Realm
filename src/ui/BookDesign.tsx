import {useEffect,useId,useRef,useState,type ReactNode} from 'react'
import {elements,forms,heights,ordered,styles,width,growth,type Appearance,type Item} from '../domain/collection'
import {finishBook,matchingPreset,presets} from '../domain/appearance'
import type {Catalog} from '../domain/catalog'
import {Binding,BookBinding,Stamp,trimSuggestion} from './Binding'
import * as labels from './collectionLabels'

type Stats=ReadonlyMap<string,{words:number}>
type DesignProps={
  data:Catalog;item?:Item;parent:string;stats:Stats;name:string;number:number
  a:Appearance;original:Appearance;change:(a:Appearance)=>void;children:ReactNode
}

const names={observatory:'Обсерватория',herbarium:'Гербарий',ember:'Угли',frost:'Иней'}
const symbols:Record<string,string>={'✧':'Искра','☾':'Луна','❧':'Лист','✦':'Звезда','◇':'Кристалл','☼':'Солнце','':'Без символа'}
const hints={
  book:'Книга со страницами по порядку',grimoire:'Разделы и связи между записями',scroll:'Одна длинная запись',
  volumes:'Цвета задают общие пояса. Остальное оформление унаследуют новые тома. У каждого тома свой переплёт.',
  volume:'Изменения касаются только этого тома. Цвета поясов задаёт собрание.'
}

function Choices<T extends string>({label,values,value,onPick,caption,render,kind}:{
  label:string;values:readonly T[];value:T|undefined;onPick:(key:T)=>void;caption:(key:T)=>string
  render:(key:T)=>ReactNode;kind:string
}){
  const group=useId()
  return <div className={'design-choices '+kind} role="radiogroup" aria-label={label}>
    {values.map(key=><label key={key} title={caption(key)}>
      <input type="radio" aria-label={caption(key)} name={group} value={key} checked={value===key} onChange={()=>onPick(key)}/>
      {render(key)}
    </label>)}
  </div>
}

function Colour({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}){
  const [invalid,setInvalid]=useState<string|null>(null)
  const message=useId()
  return <div className="design-colour">
    <label>{label}<input type="color" value={value} onChange={e=>{setInvalid(null);onChange(e.target.value)}}/></label>
    <input aria-label={label+' HEX'} maxLength={7} pattern="#[a-fA-F0-9]{6}" required spellCheck={false}
      aria-invalid={invalid!==null} aria-describedby={invalid!==null?message:undefined} value={invalid??value}
      onChange={e=>{
        const hex=e.target.value
        if(!/^#[0-9a-f]{6}$/i.test(hex)){setInvalid(hex);return}
        setInvalid(null);onChange(hex.toLowerCase())
      }}/>
    {invalid!==null&&<small role="alert" id={message}>Введите цвет в формате #315b62</small>}
  </div>
}

function Preview({data,item,parent,stats,name,number,a,original}:DesignProps){
  const [comparedDraft,setComparedDraft]=useState<Appearance>()
  const compare=comparedDraft===a
  const preview=useRef<HTMLElement>(null)
  useEffect(()=>{
    const viewport=window.visualViewport
    const dialog=preview.current?.closest('dialog')
    if(!dialog||!viewport)return
    const fit=()=>{
      const keyboard=viewport.height<window.innerHeight*.8 && viewport.scale===1
      dialog.toggleAttribute('data-keyboard',keyboard)
      if(keyboard){
        dialog.style.setProperty('--keyboard-height',viewport.height+'px')
        dialog.style.setProperty('--keyboard-top',viewport.offsetTop+'px')
      }
    }
    fit()
    viewport.addEventListener('resize',fit)
    viewport.addEventListener('scroll',fit)
    return ()=>{
      viewport.removeEventListener('resize',fit)
      viewport.removeEventListener('scroll',fit)
    }
  },[])
  const design=compare?original:a
  const volume=design.form==='volume'
  const group=volume?data.books.find(b=>b.id===parent):undefined
  const shelf=data.shelves.find(s=>s.id===(group?.place.parent??parent))
  const cabinet=data.cases.find(c=>c.id===shelf?.place.parent)
  const members=design.form==='volumes'&&item?ordered(data.books,item.id):[]
  const siblings=ordered(data.books,parent)
  const position=item?siblings.findIndex(b=>b.id===item.id):siblings.length
  const words=(b?:Item)=>stats.get(b?.id??'')?.words??0
  function neighbour(book?:Item,last=false){
    if(!book)return null
    const set=book.place.appearance?.form==='volumes'?ordered(data.books,book.id):[]
    const adjacent=(last?set.at(-1):set[0])??book
    return <BookBinding book={adjacent} series={set.length?book.place.appearance:group?.place.appearance} words={words(adjacent)}/>
  }
  const props={a:design,title:name,words:words(item),collection:group?.place.appearance,number:volume&&number?number:undefined}
  return <aside ref={preview} className="binding-preview" aria-label="Предпросмотр оформления">
    <div className="design-front"><Binding {...props} cover/></div>
    <div className="design-shelf case-sample" data-theme={cabinet?.place.theme}>
      <div className="design-row">
        {neighbour(siblings[position-1],true)}
        <span className="design-target">{members.length?members.map(v=><BookBinding key={v.id} book={v} series={design} words={words(v)}/>):<Binding {...props}/>}</span>
        {neighbour(siblings[position+1])}
      </div>
    </div>
    <div className="design-caption">
      <span>{compare?'Исходный вид':members.length?'Общие пояса':labels.materials[cabinet?.place.theme??'walnut']}</span>
      <button type="button" aria-pressed={compare} onClick={()=>setComparedDraft(compare?undefined:a)}>{compare?'К изменениям':'Сравнить'}</button>
    </div>
    {a.description.trim()&&<div className="design-note"><strong>{name||labels.forms[a.form]}</strong><p>{a.description}</p></div>}
  </aside>
}

export function BookDesign(props:DesignProps){
  const {a,change,original,item,stats}=props
  const [colourRevision,resetColours]=useState(0)
  const preset=matchingPreset(a),scroll=a.form==='scroll'
  const suggestion=trimSuggestion(a)
  const measured=Math.round(width(a,stats.get(item?.id??'')?.words??0))
  function update(values:Partial<Appearance>){
    change({...a,...values})
  }
  function section(title:string,reset:()=>void){
    return <div className="design-heading"><strong>{title}</strong>
      <button type="button" aria-label={'Сбросить · '+title} onClick={reset}>Сбросить</button></div>
  }
  const {binding,trim,style,symbol,element,height,thickness,manualWidth}=original
  const symbolOptions=Object.keys(symbols)
  if(!symbolOptions.includes(original.symbol))symbolOptions.unshift(original.symbol)
  return <div className="design-layout">
    <Preview {...props}/>
    <div className="design-fields">
      {props.children}
      {a.form!=='volume' && item?.place.appearance?.form!=='volumes'&&<>
        <strong>Форма</strong>
        <Choices kind="forms" label="Форма" values={forms.filter(f=>f!=='volume')} value={a.form}
          caption={key=>labels.forms[key]} onPick={form=>update({form})}
          render={key=><><span aria-hidden="true" className={'form-icon '+key}/>{key==='volumes'?'Тома':labels.forms[key]}</>}/>
      </>}
      <small className="design-hint">{hints[a.form]}</small>
      <div className="design-heading"><strong>Оформление</strong><span>{preset?names[preset]:'Свой стиль'}</span></div>
      <Choices kind="presets" label="Оформление" values={presets} value={preset}
        caption={key=>names[key]} onPick={id=>{resetColours(n=>n+1);change(finishBook(a,id))}}
        render={id=><><Binding cover title={props.name} a={finishBook(a,id)}/><span>{names[id]}</span></>}/>
      <details open={!!item}>
        <summary>Переплёт и размеры</summary>
        {section('Цвета',()=>{resetColours(n=>n+1);update({binding,trim})})}
        <div className="design-pair" key={colourRevision}>
          <Colour label={scroll?'Лента':'Переплёт'} value={a.binding} onChange={binding=>update({binding})}/>
          <Colour label={scroll?'Кант ленты':'Украшения'} value={a.trim} onChange={trim=>update({trim})}/>
        </div>
        {suggestion&&<button type="button" className="suggest-trim" onClick={()=>{resetColours(n=>n+1);update({trim:suggestion})}}>
          <i style={{background:suggestion}}/> Подобрать контрастную отделку</button>}
        {section('Детали',()=>update({style,symbol,element}))}
        {!scroll&&<Choices kind="styles" label="Корешок" values={styles} value={a.style} caption={key=>labels.styles[key]}
          onPick={style=>update({style})} render={key=><><span className={'style-sample '+key} style={{backgroundColor:a.binding,color:a.trim}}/>{labels.styles[key]}</>}/>}
        <span>Символ</span>
        <Choices kind="symbols" label="Символ" values={symbolOptions} value={a.symbol} caption={key=>Object.hasOwn(symbols,key)?symbols[key]:key}
          onPick={symbol=>update({symbol})} render={key=>key?<Stamp symbol={key}/>:'Нет'}/>
        <span>Стихия</span>
        <Choices kind="elements" label="Стихия" values={elements} value={a.element} caption={key=>labels.elements[key]}
          onPick={element=>update({element})} render={key=>key==='none'?'Нет':<><Stamp element={key}/>{labels.elements[key]}</>}/>
        {section('Размеры',()=>update({height,thickness,manualWidth}))}
        <span>Высота</span>
        <Choices kind="heights" label="Высота" values={heights} value={a.height} caption={key=>labels.heightNames[key]}
          onPick={height=>update({height})} render={key=><><i style={{height:labels.heights[key]*.32,backgroundColor:a.binding}}/>{labels.heightNames[key]}</>}/>
        <label>Толщина<select value={a.thickness} onChange={e=>update({
          thickness:e.target.value as Appearance['thickness'],
          manualWidth:Math.max(growth.min,Math.min(growth.max,Math.round(a.manualWidth)))
        })}>
          <option value="auto">По объёму текста</option><option value="manual">Вручную</option></select></label>
        {a.thickness==='auto'?<small>Сейчас {measured} px · корешок растёт вместе с текстом</small>:
          <div className="design-width">
            <input type="range" aria-label="Ширина" min={growth.min} max={growth.max} value={a.manualWidth} onChange={e=>update({manualWidth:e.target.valueAsNumber})}/>
            <input type="number" aria-label="Ширина в пикселях" required min={growth.min} max={growth.max} value={a.manualWidth||''}
              onChange={e=>update({manualWidth:e.target.valueAsNumber||0})}/> px
          </div>}
      </details>
      <label>Описание<textarea rows={2} value={a.description} onChange={e=>update({description:e.target.value})}/></label>
      <button type="button" className="design-restore" onClick={()=>{resetColours(n=>n+1);change({...original,form:a.form,description:a.description})}}>Вернуть исходное оформление</button>
    </div>
  </div>
}
