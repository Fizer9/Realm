export const forms={scroll:'Свиток',book:'Книга',grimoire:'Гримуар',volumes:'Собрание томов',volume:'Том'}
export const heights={pocket:76,normal:98,large:115,tall:132}
export const heightNames={pocket:'Карманная',normal:'Обычная',large:'Большая',tall:'Высокий гримуар'}
export const sizes={compact:'Компактный',regular:'Обычный',large:'Большой'}
export const materials={walnut:'Орех',ebony:'Тёмное дерево',birch:'Светлое дерево',astral:'Астральный'}
export const elements={astral:'Астральная',fire:'Огненная',nature:'Природная',ice:'Ледяная',none:'Без стихии'}
export const styles={bands:'Тиснёные пояса',filigree:'Филигрань',plain:'Гладкая кожа'}
export type Kind='case'|'shelf'|'book'
export type Appearance={form:keyof typeof forms;height:keyof typeof heights;thickness:'auto'|'manual';manualWidth:number;binding:string;trim:string;style:keyof typeof styles;symbol:string;element:keyof typeof elements;description:string}
export type Place={trashedPages?:Record<string,number>;parent:string|null;order:string;theme?:keyof typeof materials;size?:keyof typeof sizes;volumeNumber?:number;appearance?:Appearance}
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
export function between(left='',right=''){
  if(left && right && left>=right)throw Error('Порядок изменился. Обновите библиотеку.')
  let prefix='', bounded=!!right
  for(let i=0;i<4000;i++){
    const lo=parseInt(left[i]??'0',16), hi=bounded?parseInt(right[i]??'f',16):15
    if(hi-lo>1)return prefix+Math.floor((hi+lo)/2).toString(16)+crypto.randomUUID().replaceAll('-','')+'8'
    prefix+=lo.toString(16)
    if(lo<hi)bounded=false
  }
  throw Error('Слишком много вставок в одну позицию. Выберите соседнюю позицию.')
}


export function shelfLabel(shelf:Item,shelves:Item[]){
  return shelf.title||'Полка '+(ordered(shelves,shelf.place.parent).findIndex(s=>s.id===shelf.id)+1)
}
