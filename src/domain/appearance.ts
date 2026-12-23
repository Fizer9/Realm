import {bindingMaterials, decorationFinishes, elements, reliefs, styles, visibility, type Appearance, type Item, type Place, type Treatment} from './collection'

export type Finish = Pick<Appearance,'binding'|'trim'|'style'|'symbol'|'element'|'treatment'>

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
    [value.binding,value.trim].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)) &&
    typeof value.symbol==='string' && Array.from(value.symbol).length<=4 &&
    (value.treatment==null || validTreatment(value.treatment))
}

function sameTreatment(a:Treatment=classic,b:Treatment=classic){
  return keys.every(key=>a[key]===b[key])
}

// A style carries no identity, dimensions, description or collection membership.
export function finishOf({binding,trim,style,symbol,element,treatment}:Finish):Finish{
  const finish={binding,trim,style,symbol,element}
  return treatment&&!sameTreatment(treatment)?{...finish,treatment:{...treatment}}:finish
}

export function sameFinish(a:Finish,b:Finish){
  return a.binding.toLowerCase()===b.binding.toLowerCase() && a.trim.toLowerCase()===b.trim.toLowerCase() &&
    a.style===b.style && a.symbol===b.symbol && a.element===b.element &&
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
  const {treatment,...base}=a
  return {...base,...finishOf(typeof source==='string'?finishes[source]:source)}
}

export function matchingPreset(a:Appearance) {
  return presets.find(id=>sameFinish(a,finishes[id]))
}

export function unchangedBook(item:Item,title:string,place:Place){
  const previous=item.place, a=place.appearance, b=previous.appearance
  return a && b && title===item.title && previous.parent===place.parent && previous.order===place.order
    && previous.volumeNumber===place.volumeNumber
    && sameFinish(a,b) && a.form===b.form && a.description===b.description
    && a.height===b.height && a.thickness===b.thickness && a.manualWidth===b.manualWidth
}
