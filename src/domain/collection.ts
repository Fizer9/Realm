export const forms = ['scroll', 'book', 'grimoire', 'volumes', 'volume'] as const
export const heights = ['pocket', 'normal', 'large', 'tall'] as const
export const sizes = ['compact', 'regular', 'large'] as const
export const materials = ['walnut', 'ebony', 'birch', 'astral'] as const
export const elements = ['astral', 'fire', 'nature', 'ice', 'none'] as const
export const styles = ['bands', 'filigree', 'plain'] as const

export const bindingMaterials=['leather','cloth','vellum','suede','lacquer'] as const
export const decorationFinishes=['classic','ink','gold','silver','bronze','copper'] as const
export const reliefs=['raised','flat','pressed'] as const
export const visibility=['auto','show','hide'] as const
export type Treatment={
  material:typeof bindingMaterials[number]
  finish:typeof decorationFinishes[number]
  relief:typeof reliefs[number]
  strength:number
  wear:number
  corners:typeof visibility[number]
  frame:typeof visibility[number]
  bands:typeof visibility[number]
}

export type Kind='case'|'shelf'|'book'
export const coverLayouts=['classic','grimoire','minimal','royal','illustrated','manuscript'] as const
export const borderStyles=['auto','single','double','dotted'] as const
export const typefaces=['auto','georgia','times','sans','mono','italic'] as const
export const weights=['auto','normal','bold'] as const
export const alignments=['start','center','end'] as const
export const directions=['horizontal','up','down'] as const
export const positions=['auto','before','after'] as const

export type Lettering={
  font:typeof typefaces[number]
  weight:typeof weights[number]
  size:number
  spacing:number
  align:typeof alignments[number]
  direction:typeof directions[number]
  colour:string
  symbolSize:number
  position:typeof positions[number]
  showTitle:boolean
  showSymbol:boolean
  showDecorations:boolean
}
export type Artwork={jpeg:string;zoom:number;x:number;y:number}
export type Appearance={
  artwork?:Artwork
  treatment?:Treatment
  layout?:typeof coverLayouts[number]
  border?:typeof borderStyles[number]
  coverType?:Lettering
  spineType?:Lettering
  author?:string
  subtitle?:string
  form:typeof forms[number]
  height:typeof heights[number]
  thickness:'auto'|'manual'
  manualWidth:number
  binding:string
  trim:string
  style:typeof styles[number]
  symbol:string
  element:typeof elements[number]
  description:string
}
export type Place={trashedPages?:Record<string,number>;parent:string|null;order:string;theme?:typeof materials[number];size?:typeof sizes[number];volumeNumber?:number;appearance?:Appearance}
export type Item={id:string;title:string;etag:string;revision:number;place:Place;createdAt?:string;updatedAt?:string;tags?:string[];parentId?:string;links?:string[]}
export const defaults:Appearance={form:'grimoire',height:'normal',thickness:'auto',manualWidth:38,binding:'#315b62',trim:'#dfc588',style:'bands',symbol:'✧',element:'astral',description:''}
export const growth={min:16,max:80,scale:800,reference:100000}
export function width(a:Appearance,words:number){
  const {min,max,scale,reference}=growth
  return a.thickness==='manual'?Math.min(max,Math.max(min,a.manualWidth)):min+(max-min)*Math.min(1,Math.log1p(Math.max(0,words)/scale)/Math.log1p(reference/scale))
}
export function ordered(items:Item[],parent:string|null){
  return items.filter(i=>i.place.parent===parent).sort((a,b)=>{
    if(a.place.order===b.place.order)return a.id.localeCompare(b.id)
    return a.place.order<b.place.order?-1:1
  })
}
// Hexadecimal fractional positions compare lexicographically. A unique suffix
// preserves a total order when two offline devices insert into the same gap.
export function between(suffix:string,left='',right=''){
  if(left && right && left>=right)throw Error('Порядок изменился. Обновите библиотеку.')
  let prefix='', bounded=!!right
  for(let i=0;i<4000;i++){
    const lo=parseInt(left[i]??'0',16), hi=bounded?parseInt(right[i]??'f',16):15
    if(hi-lo>1)return prefix+Math.floor((hi+lo)/2).toString(16)+suffix.replaceAll('-','')+'8'
    prefix+=lo.toString(16)
    if(lo<hi)bounded=false
  }
  throw Error('Слишком много вставок в одну позицию. Выберите соседнюю позицию.')
}
