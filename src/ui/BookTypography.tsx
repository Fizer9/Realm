import {
  alignments,borderStyles,coverLayouts,directions,positions,typefaces,weights,
  type Appearance,type Lettering
} from '../domain/collection'
import {coverDefaults,spineDefaults,finishBook} from '../domain/appearance'
import {Binding,bindingInk,horizontalSpineWidth} from './Binding'
import {Choices} from './DesignChoices'
import {ArtworkEditor} from './ArtworkEditor'

const layouts={
  classic:'Классика',grimoire:'Гримуар',minimal:'Минимализм',
  royal:'Королевский',illustrated:'Иллюстрация',manuscript:'Рукопись'
}
const fonts={auto:'По макету',georgia:'Georgia',times:'Times New Roman',sans:'Без засечек',mono:'Моноширинный',italic:'Курсив'}
const weightNames={auto:'По макету',normal:'Обычное',bold:'Полужирное'}
const directionNames={horizontal:'Горизонтально',up:'Снизу вверх',down:'Сверху вниз'}
const placement={auto:'По макету',before:'Над названием',after:'Под названием'}
const borders={auto:'По макету',single:'Одинарная',double:'Двойная',dotted:'Пунктир'}
const visibility={showTitle:'Заголовок',showSymbol:'Символ',showDecorations:'Украшения'}

type SelectProps<T extends string>={
  label:string;values:readonly T[];names:Record<T,string>;value:T;pick:(value:T)=>void
}
function Select<T extends string>({label,values,names,value,pick}:SelectProps<T>){
  return <label>{label}
    <select aria-label={label} value={value} onChange={event=>pick(event.target.value as T)}>
      {values.map(key=><option value={key} key={key}>{names[key]}</option>)}
    </select>
  </label>
}

type Props={
  a:Appearance
  title:string
  change:(appearance:Appearance)=>void
  number?:number
  importing:(busy:boolean)=>void
}

export function CoverControls({a,title,change,number,importing}:Props){
  return <>
    <Choices kind="cover-layouts" label="Макет обложки" values={coverLayouts} value={a.layout??'classic'}
      caption={layout=>layouts[layout]} onPick={layout=>change(finishBook(a,{...a,layout}))}
      render={layout=><><Binding a={{...a,layout}} title={title} number={number} cover/>{layouts[layout]}</>}/>
    <ArtworkEditor book={a} change={change} importing={importing}/>
    <div className="design-pair">
      <label>Автор<input maxLength={160} value={a.author??''} onChange={e=>change({...a,author:e.target.value||undefined})}/></label>
      <label>Подзаголовок<input maxLength={160} value={a.subtitle??''} onChange={e=>change({...a,subtitle:e.target.value||undefined})}/></label>
    </div>
  </>
}

export function FrameStyle({a,change}:Pick<Props,'a'|'change'>){
  return <Select label="Стиль рамки" values={borderStyles} names={borders}
    value={a.border??'auto'} pick={border=>change(finishBook(a,{...a,border}))}/>
}

export function BookTypography({a,change,width,cover=false}:Pick<Props,'a'|'change'>&{width:number;cover?:boolean}){
  const type=cover?(a.coverType??coverDefaults):(a.spineType??spineDefaults)
  const ink=bindingInk(a,type.colour)
  const horizontal=type.direction==='horizontal'&&(cover||width>=horizontalSpineWidth)
  const alignmentNames=horizontal?{start:'Слева',center:'По центру',end:'Справа'}:
    type.direction==='down'?{start:'Сверху',center:'По центру',end:'Снизу'}:{start:'Снизу',center:'По центру',end:'Сверху'}
  function update(values:Partial<Lettering>){
    const key=cover?'coverType':'spineType'
    change(finishBook(a,{...a,[key]:{...type,...values}}))
  }
  function slider(key:'size'|'spacing'|'symbolSize',label:string,min:number,max:number){
    return <label>{label} · {type[key]}%
      <input type="range" aria-label={label} min={min} max={max} value={type[key]}
        onChange={e=>update({[key]:e.target.valueAsNumber})}/>
    </label>
  }
  return <div className="book-typography">
    <strong>Надпись и символ</strong>
    <div className="letter-visibility">
      {(['showTitle','showSymbol','showDecorations'] as const).map(key=><label key={key}>
        <input type="checkbox" checked={type[key]} onChange={e=>update({[key]:e.target.checked})}/>{visibility[key]}
      </label>)}
    </div>
    <div className="design-pair type-controls">
      <Select label="Шрифт" names={fonts} values={typefaces} value={type.font} pick={font=>update({font})}/>
      <Select label="Начертание" names={weightNames} values={weights} value={type.weight} pick={weight=>update({weight})}/>
      <Select label="Направление" names={directionNames} values={directions} value={type.direction} pick={direction=>update({direction})}/>
      <Select label="Выравнивание" names={alignmentNames} values={alignments} value={type.align} pick={align=>update({align})}/>
      {slider('size','Размер букв',75,130)}
      {slider('spacing','Интервал букв',-3,15)}
    </div>
    {!cover&&<small>Ширина {Math.round(width)} px{!horizontal&&type.direction==='horizontal'&&
      <> · На корешке уже {horizontalSpineWidth} px название читается снизу вверх.</>}</small>}
    <div className="letter-ink">
      <label>Цвет букв<input type="color" value={type.colour==='auto'?ink:type.colour} onChange={e=>update({colour:e.target.value})}/></label>
      <button type="button" aria-pressed={type.colour==='auto'} onClick={()=>update({colour:'auto'})}>Автоконтраст</button>
    </div>
    {type.colour!=='auto'&&type.colour!==ink&&<small role="status">Для читаемости выбранный цвет заменён на {ink} при показе.</small>}
    {type.showSymbol&&a.symbol&&<div className="design-pair type-controls">
      <Select label="Положение символа" names={placement} values={positions} value={type.position} pick={position=>update({position})}/>
      {slider('symbolSize','Размер символа',60,150)}
    </div>}
  </div>
}
