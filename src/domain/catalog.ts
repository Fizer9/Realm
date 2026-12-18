import type {Item, Kind, Place} from './collection'
import {between, ordered} from './collection'

export type Meta = {id:string; title:string; revision:number; updatedAt:string; grimoireId?:string; etag?:string;words?:number;links?:string[];parentId?:string;createdAt?:string;tags?:string[]}
export type Entry = {meta:Meta; body:string; etag:string;words:number}
export type Catalog = {discarded?:Item[];changedInTrash?:string[];cases:Item[];shelves:Item[];books:Item[];pages:Meta[];trash:Meta[];root:string}

// Keep the page files in sync while the parent is in Trash. Only the UI
// projection hides them. Compare revisions so offline edits remain visible.
export function visibleCatalog(c:Catalog):Catalog{
  const discarded=c.books.filter(b=>b.place.trashedPages)
  if(!discarded.length)return c
  const hidden=new Set(discarded.map(b=>b.id))
  const changedInTrash=discarded.filter(b=>{
    const revisions=b.place.trashedPages!
    const pages=pagesOf(c,b.id)
    return pages.length!==Object.keys(revisions).length || pages.some(p=>revisions[p.id]!==p.revision)
  }).map(b=>b.id)
  return {...c,discarded,changedInTrash,books:c.books.filter(b=>!hidden.has(b.id)),
    pages:c.pages.filter(p=>!hidden.has(p.grimoireId??'')),trash:c.trash.filter(p=>!hidden.has(p.grimoireId??''))}
}

export function bookLocation(catalog:Catalog, book:Item){
  const group = book.place.appearance?.form === 'volume'
    ? catalog.books.find(b=>b.id===book.place.parent && b.place.appearance?.form==='volumes')
    : undefined
  const shelf = catalog.shelves.find(s=>s.id===(group??book).place.parent)
  const cabinet = catalog.cases.find(c=>c.id===shelf?.place.parent)
  return {group,shelf,cabinet}
}

export function canOwnPages(book:Item){
  return !book.place.trashedPages && book.place.appearance?.form!=='volumes'
}

export function restoreOptions(catalog:Catalog, book:Item){
  const shelves=catalog.shelves.filter(s=>catalog.cases.some(c=>c.id===s.place.parent))
  const {group,shelf,cabinet}=bookLocation(catalog,book)
  const volume=book.place.appearance?.form==='volume'
  return {volume,shelves,parent:volume?group?.id:cabinet?shelf?.id:undefined}
}

export function pagesOf(catalog:Catalog, book:string){
  return catalog.pages.filter(p=>p.grimoireId===book)
}

export function contents(pages:Meta[], hierarchical=true){
  const children=new Map<string,Meta[]>(),seen=new Set<string>(),rows:{page:Meta;depth:number}[]=[]
  const sorted=[...pages].sort((a,b)=>(a.createdAt??'').localeCompare(b.createdAt??'')||a.id.localeCompare(b.id))
  if(!hierarchical)return sorted.map(page=>({page,depth:0}))
  for(const page of sorted){
    const parent=page.parentId??''
    const group=children.get(parent)
    if(group)group.push(page);else children.set(parent,[page])
  }
  function add(page:Meta,depth:number){
    if(seen.has(page.id))return
    seen.add(page.id);rows.push({page,depth})
    for(const child of children.get(page.id)??[])add(child,depth+1)
  }
  for(const page of children.get('')??[])add(page,0)
  for(const page of pages)add(page,0)
  return rows
}

export function readingTarget(catalog:Catalog, bookId?:string, pageId?:string){
  const page=catalog.pages.find(p=>p.id===pageId)
  const selected=catalog.books.find(b=>b.id===(bookId??page?.grimoireId))
  if(!bookId && pageId && !selected)throw Error('Страница недоступна. Проверьте корзину.')
  if(!selected)return {book:'',group:'',id:undefined}
  if(selected.place.appearance?.form==='volumes')return {book:'',group:selected.id,id:undefined}
  const {group}=bookLocation(catalog,selected)
  const id=page?.grimoireId===selected.id?page.id:
    contents(pagesOf(catalog,selected.id),selected.place.appearance?.form==='grimoire')[0]?.page.id
  return {book:selected.id, group:group?.id??'', id}
}

export const groups = {case:'cases', shelf:'shelves', book:'books'} as const

export function rank(data:Catalog, kind:Kind, parent:string|null, id:string|undefined, before:string, suffix:string) {
  const siblings = ordered(data[groups[kind]], parent).filter(item => item.id !== id)
  const index = before ? siblings.findIndex(item => item.id === before) : siblings.length
  if (index < 0) throw Error('Положение изменилось. Повторите перенос.')
  return between(suffix, siblings[index-1]?.place.order, siblings[index]?.place.order)
}

export function trashPlacement(item:Item, pages:Meta[]):Place {
  const trashedPages = Object.fromEntries(pages.filter(p => p.grimoireId === item.id).map(p => [p.id, p.revision]))
  return {...item.place, trashedPages}
}

export function restoredPlacement(item:Item, parent:string):Place {
  const {trashedPages, ...place} = item.place
  return {...place, parent}
}

export function checkPageOwner(catalog:Catalog, book:string, parent?:string) {
  const owner = catalog.books.find(b => b.id === book)
  if (!owner || !canOwnPages(owner)) {
    throw Error('Выберите доступную книгу')
  }
  if (parent !== undefined && !catalog.pages.some(p => p.id === parent && p.grimoireId === book)) {
    throw Error('Раздел принадлежит другой книге или недоступен')
  }
}

export function checkPlacement(catalog:Catalog, kind:Kind, place:Place, old?:Item) {
  const form = place.appearance?.form
  const previous = old?.place.appearance?.form
  if ((previous === 'volumes' && form !== previous) || (old && (previous === 'volume') !== (form === 'volume'))) {
    throw Error('Структуру собрания и принадлежность тома нужно сохранить')
  }
  if (form === 'volume') {
    const group = catalog.books.find(b => b.id === place.parent)
    if (group?.place.appearance?.form !== 'volumes' || (old && old.place.parent !== place.parent)) {
      throw Error('Тому требуется родительское собрание')
    }
  } else if (kind !== 'case') {
    const containers = kind === 'book' ? catalog.shelves : catalog.cases
    if (!containers.some(item => item.id === place.parent)) throw Error('Место назначения больше не существует')
  }
}

export function occupied(catalog:Catalog, kind:Kind, id:string){
  const children = kind === 'case' ? catalog.shelves : catalog.books
  return children.some(i => !i.place.trashedPages && i.place.parent === id)
}

export function removeContainer(catalog:Catalog, kind:Kind, id:string) {
  if (kind === 'book') throw Error('Используйте корзину для книг')
  if (!id) throw Error('Выберите предмет')
  if (occupied(catalog,kind,id)) {
    throw Error('Сначала переместите содержимое в другое место')
  }
  return catalog[groups[kind]].filter(i => i.id !== id)
}

export function existingCreation(items:Item[], item:Item) {
  const existing = items.find(i => i.id === item.id)
  if (existing && (existing.title !== item.title || existing.place.parent !== item.place.parent)) {
    throw Error('Этот идентификатор уже занят')
  }
  return existing
}

// Keep the original ID on the first volume so existing pages keep their owner.
export function splitCollection(item:Item, groupId:string, volumeEtag:string) {
  const appearance = item.place.appearance
  if (appearance?.form !== 'volumes') throw Error('Выберите собрание томов')
  const group = {...item, id:groupId}
  const volume:Item = {...item, etag:volumeEtag, place:{
    parent:groupId, order:'8', volumeNumber:1, appearance:{...appearance, form:'volume'}
  }}
  return {group, volume}
}

export function togglePageLink(page:Meta, target:string, pages:Meta[]) {
  const links = page.links ?? []
  // Removing a link must still work after its target has been deleted.
  if (links.includes(target)) return links.filter(id => id !== target)
  if (target === page.id || !pages.some(p => p.id === target && p.grimoireId === page.grimoireId)) {
    throw Error('Выберите другую запись этого гримуара')
  }
  return [...links, target]
}
