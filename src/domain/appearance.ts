import {
  alignments,bindingMaterials,borderStyles,coverLayouts,decorationFinishes,directions,elements,
  positions,reliefs,styles,typefaces,visibility,weights,
  type Appearance,type Item,type Lettering,type Place,type Treatment
} from './collection'
import {sameArtwork} from './artwork'

export type Finish = Pick<Appearance,'binding'|'trim'|'style'|'symbol'|'element'|'treatment'|'layout'|'border'|'coverType'|'spineType'>
export const coverDefaults:Lettering={
  font:'auto',weight:'auto',size:100,spacing:0,align:'center',direction:'horizontal',colour:'auto',
  symbolSize:100,position:'auto',showTitle:true,showSymbol:true,showDecorations:true
}
export const spineDefaults:Lettering={...coverDefaults,direction:'up',spacing:1}
const letterKeys=Object.keys(coverDefaults) as (keyof Lettering)[]
const hex=(value:string)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
const within=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max

function validLettering(t:Lettering){
  return typeof t==='object' && Object.keys(t).length===letterKeys.length &&
    typefaces.includes(t.font) && weights.includes(t.weight) && alignments.includes(t.align) &&
    directions.includes(t.direction) && positions.includes(t.position) &&
    (t.colour==='auto'||hex(t.colour)) && within(t.size,75,130) && within(t.spacing,-3,15) &&
    within(t.symbolSize,60,150) && typeof t.showTitle==='boolean' &&
    typeof t.showSymbol==='boolean' && typeof t.showDecorations==='boolean'
}

function sameLetters(a:Lettering,b:Lettering){
  return letterKeys.every(key=>a[key]===b[key])
}

export function newVolume({author,subtitle,artwork,...design}:Appearance):Appearance{
  return {...design,form:'volume'}
}

export const classic:Treatment={
  material:'leather',finish:'classic',relief:'raised',strength:100,wear:0,
  corners:'auto',frame:'auto',bands:'auto'
}
const keys=Object.keys(classic) as (keyof Treatment)[]
const percentage=(n:number)=>Number.isInteger(n)&&n>=0&&n<=100

function validTreatment(value:Treatment){
  return typeof value==='object' && Object.keys(value).length===keys.length &&
    bindingMaterials.includes(value.material) && decorationFinishes.includes(value.finish) &&
    reliefs.includes(value.relief) && percentage(value.strength) && percentage(value.wear) &&
    visibility.includes(value.corners) && visibility.includes(value.frame) && visibility.includes(value.bands)
}

export function validFinish(value:Finish){
  return !!value && styles.includes(value.style) && elements.includes(value.element) &&
    [value.binding,value.trim].every(hex) &&
    (value.layout==null||coverLayouts.includes(value.layout)) &&
    (value.border==null||borderStyles.includes(value.border)) &&
    (value.coverType==null||validLettering(value.coverType)) &&
    (value.spineType==null||validLettering(value.spineType)) &&
    typeof value.symbol==='string' && Array.from(value.symbol).length<=4 &&
    (value.treatment==null || validTreatment(value.treatment))
}

function sameTreatment(a:Treatment=classic,b:Treatment=classic){
  return keys.every(key=>a[key]===b[key])
}

// A style carries no identity, dimensions, description or collection membership.
export function finishOf(source:Finish):Finish{
  const {binding,trim,style,symbol,element,treatment,layout,border,coverType,spineType}=source
  const finish:Finish={binding,trim,style,symbol,element}
  if(treatment&&!sameTreatment(treatment))finish.treatment={...treatment}
  if(layout&&layout!=='classic')finish.layout=layout
  if(border&&border!=='auto')finish.border=border
  if(coverType&&!sameLetters(coverType,coverDefaults))finish.coverType={...coverType}
  if(spineType&&!sameLetters(spineType,spineDefaults))finish.spineType={...spineType}
  return finish
}

export function sameFinish(a:Finish,b:Finish){
  return a.binding.toLowerCase()===b.binding.toLowerCase() && a.trim.toLowerCase()===b.trim.toLowerCase() &&
    a.style===b.style && a.symbol===b.symbol && a.element===b.element &&
    (a.layout??'classic')===(b.layout??'classic') && (a.border??'auto')===(b.border??'auto') &&
    sameLetters(a.coverType??coverDefaults,b.coverType??coverDefaults) &&
    sameLetters(a.spineType??spineDefaults,b.spineType??spineDefaults) &&
    sameTreatment(a.treatment??classic,b.treatment??classic)
}

export const finishes = {
  observatory:{binding:'#283d64',trim:'#e5c889',style:'filigree',symbol:'☾',element:'astral'},
  herbarium:{binding:'#38533e',trim:'#c6a565',style:'plain',symbol:'❧',element:'nature'},
  ember:{binding:'#702e31',trim:'#e69f71',style:'bands',symbol:'✦',element:'fire'},
  frost:{binding:'#456582',trim:'#d3e9ef',style:'filigree',symbol:'◇',element:'ice'}
} satisfies Record<string,Finish>

export type Preset = keyof typeof finishes
export const presets = Object.keys(finishes) as Preset[]

export function finishBook(a:Appearance,source:Preset|Finish):Appearance {
  const {treatment,layout,border,coverType,spineType,...base}=a
  return {...base,...finishOf(typeof source==='string'?finishes[source]:source)}
}

export function matchingPreset(a:Appearance) {
  return presets.find(id=>sameFinish(a,finishes[id]))
}

// Reset only the properties owned by this section. Keep the book's identity and text.
export function restoreDesign(a:Appearance,original:Appearance,part:'cover'|'spine'|'finish'|'all'):Appearance{
  const {author,subtitle,description,form}=a
  if(part==='all')return {...original,author,subtitle,description,form}
  const current=a.treatment??classic,initial=original.treatment??classic
  const {corners,frame,bands}=current
  let next:Appearance
  if(part==='cover'){
    const {layout,border,coverType,artwork}=original
    next={...a,layout,border,coverType,artwork,treatment:{...current,corners:initial.corners,frame:initial.frame}}
  }else if(part==='spine'){
    const {spineType,height,thickness,manualWidth,style}=original
    next={...a,spineType,height,thickness,manualWidth,style,treatment:{...current,bands:initial.bands}}
  }else{
    const {binding,trim,symbol,element}=original
    next={...a,binding,trim,symbol,element,treatment:{...initial,corners,frame,bands}}
  }
  return finishBook(next,next)
}

export function unchangedBook(item:Item,title:string,place:Place){
  const previous=item.place, a=place.appearance, b=previous.appearance
  return a && b && title===item.title && previous.parent===place.parent && previous.order===place.order
    && previous.volumeNumber===place.volumeNumber
    && sameFinish(a,b) && a.form===b.form && a.description===b.description
    && (a.author??'')===(b.author??'') && (a.subtitle??'')===(b.subtitle??'')
    && sameArtwork(a.artwork,b.artwork)
    && a.height===b.height && a.thickness===b.thickness && a.manualWidth===b.manualWidth
}
