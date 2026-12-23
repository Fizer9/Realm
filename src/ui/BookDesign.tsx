import {useEffect,useId,useRef,useState,type ReactNode} from 'react'
import {Choices} from './DesignChoices'
import {DesignLibrary} from './DesignLibrary'
import {DesignTabs} from './DesignTabs'
import {BookTypography,CoverControls,FrameStyle} from './BookTypography'
import {bindingMaterials,decorationFinishes,reliefs,visibility,type Treatment,elements,forms,heights,ordered,styles,width,growth,type Appearance,type Item} from '../domain/collection'
import {classic,finishBook,matchingPreset,presets,restoreDesign,type Finish} from '../domain/appearance'
import type {Catalog} from '../domain/catalog'
import {Binding,BookBinding,Stamp,metals,trimColour,trimSuggestion} from './Binding'
import * as labels from './collectionLabels'

type Stats=ReadonlyMap<string,{words:number}>
type DesignProps={
  data:Catalog;item?:Item;parent:string;stats:Stats;name:string;number:number
  a:Appearance;original:Appearance;change:(a:Appearance)=>void;children:ReactNode
  importing:(busy:boolean)=>void
}

const fabrics={leather:'Кожа',cloth:'Ткань',vellum:'Пергамент',suede:'Замша',lacquer:'Лак'}
const finishes={classic:'Классика',ink:'Матовая краска',gold:'Золото',silver:'Серебро',bronze:'Бронза',copper:'Медь'}
const depth={raised:'Выпуклые',flat:'Плоские',pressed:'Вдавленные'}
const modes={auto:'По стилю',show:'Показать',hide:'Скрыть'}
const details={corners:'Уголки',frame:'Рамка',bands:'Пояса'}
const names={observatory:'Обсерватория',herbarium:'Гербарий',ember:'Угли',frost:'Иней'}
const symbols:Record<string,string>={'✧':'Искра','☾':'Луна','❧':'Лист','✦':'Звезда','◇':'Кристалл','☼':'Солнце','':'Без символа'}
const hints={
  book:'Книга со страницами по порядку',grimoire:'Разделы и связи между записями',scroll:'Одна длинная запись',
  volumes:'Цвета задают общие пояса. Остальное оформление унаследуют новые тома. У каждого тома свой переплёт.',
  volume:'Изменения касаются только этого тома. Цвета поясов задаёт собрание.'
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

function Preview({data,item,parent,stats,name,number,a,original,compare,toggle,restore}:DesignProps&{
  compare:boolean;toggle:()=>void;restore:()=>void
}){
  const [expanded,setExpanded]=useState(false)
  const zoom=useRef<HTMLDialogElement>(null)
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
        const focused=document.activeElement
        if(focused?.closest('.design-panel'))focused.scrollIntoView({block:'nearest'})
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
    <button type="button" className="design-front" aria-label="Увеличить обложку" aria-haspopup="dialog"
      onClick={()=>{setExpanded(true);zoom.current?.showModal()}}>
      <Binding {...props} cover/>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6M10 7v6"/>
      </svg>
    </button>
    <dialog className="cover-zoom" ref={zoom} aria-label="Увеличенная обложка" onClose={()=>setExpanded(false)} onCancel={e=>e.stopPropagation()}>
      <button type="button" aria-label="Закрыть обложку" onClick={()=>zoom.current?.close()}>×</button>
      {expanded&&<Binding {...props} cover/>}
      <strong>{name||labels.forms[design.form]}</strong>
    </dialog>
    <div className="design-shelf case-sample" data-theme={cabinet?.place.theme}>
      <div className="design-row">
        {neighbour(siblings[position-1],true)}
        <span className="design-target">{members.length?members.map(v=><BookBinding key={v.id} book={v} series={design} words={words(v)}/>):<Binding {...props}/>}</span>
        {neighbour(siblings[position+1])}
      </div>
    </div>
    <div className="design-caption">
      <span aria-live="polite">{compare?'Исходный вид':members.length?'Общие пояса':labels.materials[cabinet?.place.theme??'walnut']}</span>
      <button type="button" aria-pressed={compare} onClick={toggle}>{compare?'К изменениям':'Сравнить'}</button>
      <button type="button" className="design-restore" aria-label="Вернуть исходное оформление" onClick={restore}>Вернуть исходное</button>
    </div>
  </aside>
}

export function BookDesign(props:DesignProps){
  const {a,change,original,item,stats}=props
  const [compared,setCompared]=useState<Appearance>()
  const [colourRevision,resetColours]=useState(0)
  const preset=matchingPreset(a),scroll=a.form==='scroll'
  const t=a.treatment??classic
  const customColour=t.finish==='classic'||t.finish==='ink'
  function treat(change:Partial<Treatment>){
    props.change(finishBook(a,{...a,treatment:{...t,...change}}))
  }
  function apply(source:Finish){
    resetColours(n=>n+1)
    change(finishBook(a,source))
  }
  const suggestion=customColour&&trimSuggestion(a)
  const measured=width(a,stats.get(item?.id??'')?.words??0)
  function update(values:Partial<Appearance>){
    change({...a,...values})
  }
  function section(title:string,reset:()=>void){
    return <div className="design-heading"><strong>{title}</strong>
      <button type="button" aria-label={'Сбросить · '+title} onClick={reset}>Сбросить</button></div>
  }
  function decoration(key:keyof typeof details){
    return <label>{details[key]}
      <select value={t[key]} onChange={e=>treat({[key]:e.target.value})}>
        {visibility.map(mode=><option value={mode} key={mode}>{modes[mode]}</option>)}
      </select>
    </label>
  }
  function restore(part:Parameters<typeof restoreDesign>[2]){
    if(part==='finish'||part==='all')resetColours(n=>n+1)
    change(restoreDesign(a,original,part))
  }
  const {binding,trim}=original
  const symbolOptions=Object.keys(symbols)
  if(!symbolOptions.includes(original.symbol))symbolOptions.unshift(original.symbol)
  const book=<>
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
    <DesignLibrary data={props.data} item={item} draft={a} title={props.name} apply={apply}/>
    <label>Описание<textarea rows={2} value={a.description} onChange={e=>update({description:e.target.value})}/></label>
  </>
  const cover=<>
    {section('Макет обложки',()=>restore('cover'))}
    <CoverControls a={a} title={props.name} change={change} importing={props.importing}
      number={a.form==='volume'&&props.number?props.number:undefined}/>
    {!scroll&&a.coverType?.showDecorations!==false&&<div className="trim-options">
      {decoration('corners')}{decoration('frame')}
      {t.frame!=='hide'&&<FrameStyle a={a} change={change}/>}
    </div>}
    <BookTypography a={a} change={change} width={measured} cover/>
  </>
  const spine=<>
    {section('Корешок и размеры',()=>restore('spine'))}
    {a.form==='volumes'&&<small>Новые тома унаследуют настройки корешка. У существующих томов изменятся только общие пояса.</small>}
    <span>Высота</span>
    <Choices kind="heights" label="Высота" values={heights} value={a.height} caption={key=>labels.heightNames[key]}
      onPick={height=>update({height})} render={key=><><i style={{height:labels.heights[key]*.32,backgroundColor:a.binding}}/>{labels.heightNames[key]}</>}/>
    <label>Толщина<select value={a.thickness} onChange={e=>update({
      thickness:e.target.value as Appearance['thickness'],
      manualWidth:Math.max(growth.min,Math.min(growth.max,Math.round(a.manualWidth)))
    })}>
      <option value="auto">По объёму текста</option><option value="manual">Вручную</option></select></label>
    {a.thickness==='auto'?<small>Сейчас {Math.round(measured)} px · корешок растёт вместе с текстом</small>:
      <div className="design-width">
        <input type="range" aria-label="Ширина" min={growth.min} max={growth.max} value={a.manualWidth} onChange={e=>update({manualWidth:e.target.valueAsNumber})}/>
        <input type="number" aria-label="Ширина в пикселях" required min={growth.min} max={growth.max} value={a.manualWidth||''}
          onChange={e=>update({manualWidth:e.target.valueAsNumber||0})}/> px
      </div>}
    <BookTypography a={a} change={change} width={measured}/>
    {!scroll&&a.spineType?.showDecorations!==false&&<strong>Стиль корешка</strong>}
    {!scroll&&a.spineType?.showDecorations!==false&&<Choices kind="styles" label="Корешок" values={styles} value={a.style} caption={key=>labels.styles[key]}
      onPick={style=>update({style})} render={key=><><span className={'style-sample '+key} style={{backgroundColor:a.binding,color:trimColour(a)}}/>{labels.styles[key]}</>}/>}
    {!scroll&&(a.form==='volume'?<small>Пояса задаёт собрание.</small>:
      (a.form==='volumes'||a.spineType?.showDecorations!==false)&&decoration('bands'))}
  </>
  const finish=<>
    {section('Материал и отделка',()=>restore('finish'))}
    {!scroll&&<Choices kind="fabrics" label="Материал переплёта" values={bindingMaterials} value={t.material}
      caption={key=>fabrics[key]} onPick={material=>treat({material})}
      render={key=><><span className="material-sample" data-material={key} style={{backgroundColor:a.binding}}/>{fabrics[key]}</>}/>}
    <span>Отделка</span>
    <Choices kind="finishes" label="Отделка" values={decorationFinishes} value={t.finish}
      caption={key=>finishes[key]} onPick={finish=>{resetColours(n=>n+1);treat({finish})}}
      render={key=><><i data-finish={key} style={{backgroundColor:key==='classic'||key==='ink'?a.trim:metals[key]}}/>{finishes[key]}</>}/>
    <span>Буквы</span>
    <Choices kind="styles" label="Рельеф букв" values={reliefs} value={t.relief}
      caption={key=>depth[key]} onPick={relief=>treat({relief})} render={key=>depth[key]}/>
    <div className="design-pair treatment-sliders">
      <label>Украшения · {t.strength}%
        <input aria-label="Интенсивность украшений" type="range" min="0" max="100" value={t.strength} onChange={e=>treat({strength:e.target.valueAsNumber})}/>
      </label>
      <label>Потёртости · {t.wear}%
        <input aria-label="Потёртости" type="range" min="0" max="100" value={t.wear} onChange={e=>treat({wear:e.target.valueAsNumber})}/>
      </label>
    </div>
    {section('Цвета',()=>{resetColours(n=>n+1);update({binding,trim})})}
    <div className="design-pair" key={colourRevision}>
      <Colour label={scroll?'Лента':'Переплёт'} value={a.binding} onChange={binding=>update({binding})}/>
      {customColour&&<Colour label={scroll?'Кант ленты':'Украшения'} value={a.trim} onChange={trim=>update({trim})}/>}
      {!customColour&&<small>Цвет украшений задаёт отделка «{finishes[t.finish]}».</small>}
    </div>
    {suggestion&&<button type="button" className="suggest-trim" onClick={()=>{resetColours(n=>n+1);update({trim:suggestion})}}>
      <i style={{background:suggestion}}/> Подобрать контрастную отделку</button>}
    <strong>Общие детали</strong>
    <span>Символ</span>
    <Choices kind="symbols" label="Символ" values={symbolOptions} value={a.symbol} caption={key=>Object.hasOwn(symbols,key)?symbols[key]:key}
      onPick={symbol=>update({symbol})} render={key=>key?<Stamp symbol={key}/>:'Нет'}/>
    <span>Стихия</span>
    <Choices kind="elements" label="Стихия" values={elements} value={a.element} caption={key=>labels.elements[key]}
      onPick={element=>update({element})} render={key=>key==='none'?'Нет':<><Stamp element={key}/>{labels.elements[key]}</>}/>
  </>
  return <div className="design-layout" onChange={()=>setCompared(undefined)}>
    <Preview {...props} compare={compared===a} toggle={()=>setCompared(compared===a?undefined:a)} restore={()=>restore('all')}/>
    <DesignTabs book={book} cover={cover} spine={spine} finish={finish}/>
  </div>
}
