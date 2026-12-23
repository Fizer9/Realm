import {bookLocation,type Catalog} from '../domain/catalog'
import {ordered, type Item} from '../domain/collection'
import type * as options from '../domain/collection'

export const forms:Record<typeof options.forms[number],string>={scroll:'Свиток',book:'Книга',grimoire:'Гримуар',volumes:'Собрание томов',volume:'Том'}
export const heights:Record<typeof options.heights[number],number>={pocket:76,normal:98,large:115,tall:132}
export const heightNames:Record<typeof options.heights[number],string>={pocket:'Карманная',normal:'Обычная',large:'Большая',tall:'Высокая'}
export const sizes:Record<typeof options.sizes[number],string>={compact:'Компактный',regular:'Обычный',large:'Большой'}
export const materials:Record<typeof options.materials[number],string>={walnut:'Орех',ebony:'Тёмное дерево',birch:'Светлое дерево',astral:'Астральный'}
export const elements:Record<typeof options.elements[number],string>={astral:'Астральная',fire:'Огненная',nature:'Природная',ice:'Ледяная',none:'Без стихии'}
export const styles:Record<typeof options.styles[number],string>={bands:'Тиснёные пояса',filigree:'Филигрань',plain:'Гладкая кожа'}

export function shelfLabel(shelf:Item,shelves:Item[]){
  return shelf.title||'Полка '+(ordered(shelves,shelf.place.parent).findIndex(s=>s.id===shelf.id)+1)
}

export function bookContext(data:Catalog,item:Item){
  const {group,shelf,cabinet}=bookLocation(data,item)
  const path=shelf?[cabinet?.title,shelfLabel(shelf,data.shelves),group?.title].filter(Boolean).join(' / '):'Полка недоступна'
  return {path,series:group?.place.appearance}
}

export function locationOf(data:Catalog,item:Item){
  return bookContext(data,item).path
}

const page={
  kind:'Страница',create:'Новая страница',title:'Название страницы',actions:'Действия страницы',
  remove:'Удалить страницу',empty:'В этой книге пока нет страниц.',first:'Создать первую страницу',
  count:'Страниц',history:'История страницы в GitHub'
}
const record={
  kind:'Запись',create:'Новая запись',title:'Название записи',actions:'Действия записи',
  remove:'Удалить запись',empty:'В этом гримуаре пока нет записей.',first:'Создать первую запись',
  count:'Записей',history:'История записи в GitHub'
}
export function pageLabels(book?:Item){
  return book?.place.appearance?.form==='grimoire'?record:page
}
