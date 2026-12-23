import './binding.css'
import './lettering.css'
import {CoverArt} from './CoverArt'
import {ArtworkImage} from './ArtworkImage'
import type {CSSProperties} from 'react'
import {width,defaults,type Item,type Appearance} from '../domain/collection'
import {classic,coverDefaults,spineDefaults} from '../domain/appearance'
import {forms,heights} from './collectionLabels'

import {luminance,contrastingInk} from './contrast'

export const horizontalSpineWidth=32
export const metals={gold:'#f3cd78',silver:'#d6e5f4',bronze:'#c5995e',copper:'#ec966d'}
export function trimColour(a:Appearance){
  const finish=a.treatment?.finish??'classic'
  return finish==='classic'||finish==='ink'?a.trim:metals[finish]
}

export function trimSuggestion(a:Appearance){
  if(trimColour(a)!==a.trim)return
  const l=luminance(a.binding)+.05,t=luminance(a.trim)+.05
  return Math.max(l,t)/Math.min(l,t)<2 ? contrastingInk(a.binding) : undefined
}

const marks:Record<string,string>={
  '✧':'M12 1 Q13 11 23 12 Q13 13 12 23 Q11 13 1 12 Q11 11 12 1Z',
  '☾':'M17 2a10 10 0 1 0 4 16A9 9 0 0 1 17 2Z',
  '❧':'M3 21C8 10 18 17 21 3Q2 1 6 16M6 16 17 7M9 14Q17 22 21 14Q15 16 13 13',
  '✦':'M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z',
  '◇':'M12 1 21 12 12 23 3 12Z M12 7 16 12 12 17 8 12Z',
  '☼':'M12 1V4M12 20V23M1 12H4M20 12H23M4 4 6 6M18 18 20 20M4 20 6 18M18 6 20 4M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z'
}
const accents={
  astral:'M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z',
  nature:'M3 22 18 6M6 18Q0 4 21 2 22 21 6 18Z',
  ice:'M12 1V23M2 6 22 18M2 18 22 6M8 4 12 7 16 4M8 20 12 17 16 20',
  fire:'M11 2C17 5 14 10 18 10L19 7C26 24 4 27 4 15Q4 11 8 9L8 13Q14 9 11 2Z',
  none:''
}
export function Stamp({symbol,element}:{symbol?:string;element?:Appearance['element']}){
  const path=element?accents[element]:symbol&&Object.hasOwn(marks,symbol)?marks[symbol]:null
  return path?<svg aria-hidden="true" viewBox="0 0 24 24" fill={symbol==='✦'?'currentColor':'none'} stroke="currentColor" strokeWidth={element?2.3:1.6} strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>:<>{symbol}</>
}

export function bindingInk(a:Appearance,colour:string){
  const t=a.treatment??classic
  const scroll=a.form==='scroll'
  const metal=t.finish!=='classic'&&t.finish!=='ink'
  const background=scroll?'#f1d9a4':a.binding
  const candidate=colour==='auto'?(metal?trimColour(a):undefined):colour
  if(candidate){
    const surface=luminance(background)+.05,ink=luminance(candidate)+.05
    if(Math.max(surface,ink)/Math.min(surface,ink)>=4.5)return candidate
  }
  return scroll?'#301e12':contrastingInk(background)
}

const families={
  auto:undefined,georgia:'Georgia,serif',times:'"Times New Roman",serif',
  sans:'"Segoe UI",Arial,sans-serif',mono:'"Courier New",monospace',italic:'Georgia,serif'
}

type BindingProps={a:Appearance;title:string;words?:number;cover?:boolean;collection?:Appearance;number?:number}
export function Binding({a,title,words=0,cover=false,collection,number}:BindingProps){
  const t=a.treatment??classic
  const scroll=a.form==='scroll'
  const layout=cover?(a.layout??'classic'):'classic'
  const letters=cover?(a.coverType??coverDefaults):(a.spineType??spineDefaults)
  const {showTitle,showSymbol,showDecorations}=letters
  const ink=bindingInk(a,letters.colour)
  const trim=trimColour(a)
  const ornate=layout==='royal'||layout==='grimoire'
  const autoCorners=ornate||(layout==='classic'&&(a.style==='filigree'||a.form==='grimoire'))
  const corners=t.corners==='show'||(t.corners==='auto'&&autoCorners)
  const border=a.border??'auto'
  const frameByLayout=border!=='auto'||ornate?'show':layout==='minimal'?'hide':'auto'
  const frame=t.frame==='auto'?frameByLayout:t.frame
  const picture=layout==='illustrated'?a.artwork:undefined
  const art=picture||showDecorations&&layout!=='classic'&&layout!=='minimal'
  const stamp=showSymbol&&!!a.symbol
  const after=letters.position==='after'||(letters.position==='auto'&&layout==='minimal')
  const bands=collection?.treatment??(collection?classic:t)
  const size=width(a,words)
  const wide=size>=horizontalSpineWidth
  const direction=!cover&&!wide&&letters.direction==='horizontal'?'up':letters.direction
  const long=title.length>16||/\S{7}/u.test(title)
  const dense=cover&&!!(a.author||a.subtitle||number!==undefined)
  const css={'--leather':a.binding,'--trim':trim,'--title':ink,
    '--letter-scale':letters.size/100,'--symbol-scale':letters.symbolSize/100,
    '--letter-spacing':letters.spacing/100+'em','--letter-align':letters.align,
    '--letter-family':families[letters.font],'--letter-weight':letters.weight==='auto'?undefined:letters.weight,
    '--letter-style':letters.font==='auto'?undefined:letters.font==='italic'?'italic':'normal',
    '--strength':t.strength/100,'--band-strength':bands.strength/100,
    '--series':collection?.binding,'--series-trim':collection?trimColour(collection):undefined,
    '--emboss':luminance(ink)>.5?'#120904bc':'#fff5cd91',
    '--spine-width':size+'px','--book-height':heights[a.height]+'px',
    '--grain-offset':((title.codePointAt(0)??0)*13+title.length*7)%94+'px'} as CSSProperties
  const compact=!cover && a.height==='pocket'
  return <span aria-hidden="true" style={css} data-wide={wide} data-compact={compact} data-long={cover&&long}
    data-layout={cover?layout:undefined} data-border={cover?border:undefined} data-dense={dense}
    data-direction={direction} data-after={after} data-decorated={showDecorations}
    data-custom={cover?!!(a.coverType||dense||layout!=='classic'):!!a.spineType}
    data-material={scroll?undefined:t.material} data-finish={t.finish} data-relief={t.relief}
    data-bands={scroll?undefined:bands.bands} data-band-finish={bands.finish} data-frame={scroll?undefined:frame}
    className={['binding',a.form,a.style,a.element,cover?'cover':'',collection?'series':''].join(' ')}>
    {t.wear>0&&<span className="binding-wear" style={{opacity:t.wear/100}}/>}
    {showDecorations&&<span className="binding-edge"/>}
    {cover && !scroll && corners && showDecorations &&
      <span className="corners">{[0,1,2,3].map(n=><svg key={n} viewBox="0 0 24 24" stroke="currentColor" fill="none">
        <path d={a.form==='grimoire'?'M0 22 5 17 5 10 10 5 17 5 22 0H0ZM2 2H6L2 6Z':'M0 21Q2 12 10 10T21 0M0 10C12 10 8 0 4 5S13 12 10 0M1 1 3 3'}/>
      </svg>)}</span>}
    {number!==undefined&&<span className="volume-number">{number}</span>}
    {cover&&a.author&&<span className="cover-author">{a.author}</span>}
    {art?<span className="cover-art">
      {picture?<ArtworkImage image={picture} fallback={<CoverArt layout={layout}/>}/>:<CoverArt layout={layout}/>}
      {stamp&&<span className="sigil"><Stamp symbol={a.symbol}/></span>}
    </span>:stamp&&<span className="sigil"><Stamp symbol={a.symbol}/></span>}
    {showTitle&&<span className="spine-title">{title.trim()||forms[a.form]}</span>}
    {cover&&a.subtitle&&<span className="cover-subtitle">{a.subtitle}</span>}
    {showDecorations&&a.element!=='none'&&<span className="binding-accent"><Stamp element={a.element}/></span>}
    {showDecorations&&<span className="binding-foot"/>}
  </span>
}

export function BookBinding({book,series,cover,words}:{book:Item;series?:Appearance;cover?:boolean;words?:number}){
  return <Binding a={book.place.appearance??series??defaults} title={book.title} number={book.place.volumeNumber}
    collection={series} cover={cover} words={words}/>
}

export function Crest(){return <svg className="carving" viewBox="0 0 184 26" fill="none" aria-hidden="true">
  <g stroke="currentColor" strokeWidth=".9"><path d="M0 18h30c17 0 18-13 38-9l14 4m102 5h-30c-17 0-18-13-38-9l-14 4M18 21c26 0 32-8 50-6l15 2m83 4c-26 0-32-8-50-6l-15 2"/>
  <path d="m92 2 8 11-8 11-8-11z"/><path d="m92 7 3 6-3 6-3-6z" fill="currentColor"/></g></svg>}

