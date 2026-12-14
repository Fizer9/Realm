import type {Catalog,Entry,Meta} from './client'
import type {Item,Kind,Place} from './collection'
import {parse} from './markdown'
import type {JSONContent} from '@tiptap/react'

const catalog:Catalog={cases:[],shelves:[],books:[],pages:[],trash:[],root:'Предпросмотр в памяти'}
const pages=new Map<string,Entry>(), history=new Map<string,Entry[]>(), images=new Map<string,string>()
export function preview(op:string,args:Record<string,unknown>){
  const id=String(args.id??''),title=String(args.title??'').trim()
  const entry=pages.get(id)
  switch(op){
    case 'list':return structuredClone(catalog)
    case 'status':return {root:catalog.root,repo:'',bound:false,pending:0,conflicts:[]}
    case 'furniture':{
      const group=({case:'cases',shelf:'shelves',book:'books'} as const)[args.kind as Kind]
      const items=catalog[group], old=items.find(i=>i.id===id)
      if(id && (!old || old.etag!==args.etag))throw Error('Предмет был изменён')
      if(args.remove){
        if([...catalog.shelves,...catalog.books].some(i=>i.place.parent===id))throw Error('Сначала переместите содержимое в другое место')
        catalog[group]=items.filter(i=>i.id!==id);return null
      }
      const item:Item={id:id||String(args.createId??crypto.randomUUID()),title,revision:(old?.revision??0)+1,etag:crypto.randomUUID(),place:structuredClone(args.place as Place)}
      if(!old && items.some(i=>i.id===item.id))return structuredClone(items.find(i=>i.id===item.id))
      if(old && group==='books' && old.place.appearance?.form!=='volumes' && item.place.appearance?.form==='volumes'){
        const collection={...item,id:crypto.randomUUID()}
        items.push(collection)
        old.place={parent:collection.id,order:'8',volumeNumber:1,appearance:{...item.place.appearance,form:'volume'}}
        old.etag=crypto.randomUUID()
        return structuredClone(collection)
      }
      if(old)items.splice(items.indexOf(old),1,item);else items.push(item)
      return structuredClone(item)
    }
    case 'newPage':{
      const meta:Meta={id:crypto.randomUUID(),title,grimoireId:String(args.book),parentId:args.parent?String(args.parent):undefined,revision:1,updatedAt:new Date().toISOString(),words:0}
      catalog.pages.push(meta);pages.set(meta.id,{meta,body:'',etag:crypto.randomUUID(),words:0});return meta
    }
    case 'open':return structuredClone(entry)
    case 'save':{
      if(!entry || entry.etag!==args.etag)throw Error('Страница была изменена')
      const body=String(args.body)
      const collect=(n:JSONContent):string=>n.text??n.content?.map(collect).join(' ')??''
      const words=collect(parse(body)).match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length??0
      history.set(id,[structuredClone(entry),...(history.get(id)??[])])
      const meta={...entry.meta,title,words,revision:entry.meta.revision+1,updatedAt:new Date().toISOString()}
      const next={meta,body,words,etag:crypto.randomUUID()};pages.set(id,next)
      catalog.pages=catalog.pages.map(p=>p.id===id?meta:p);return next
    }
    case 'toggleLink':{
      const target=String(args.target)
      if(!entry||entry.etag!==args.etag||entry.meta.grimoireId!==pages.get(target)?.meta.grimoireId||target===id)throw Error('Проверьте записи и повторите')
      history.set(id,[structuredClone(entry),...(history.get(id)??[])])
      const links=entry.meta.links??[]
      entry.meta={...entry.meta,revision:entry.meta.revision+1,links:links.includes(target)?links.filter(l=>l!==target):[...links,target]}
      entry.etag=crypto.randomUUID();catalog.pages=catalog.pages.map(p=>p.id===id?entry.meta:p)
      return structuredClone(entry)
    }
    case 'history':return history.get(id)??[]
    case 'delete':if(entry && args.etag===entry.etag){catalog.trash.push(entry.meta);catalog.pages=catalog.pages.filter(p=>p.id!==id)}return null
    case 'undelete':if(entry){catalog.trash=catalog.trash.filter(p=>p.id!==id);catalog.pages.push(entry.meta)}return null
    case 'attach':{const path='../../attachments/'+crypto.randomUUID()+'.png';images.set(path,String(args.data));return path}
    case 'image':return images.get(String(args.src))
    default:throw Error('Эта операция доступна в Windows-приложении')
  }
}

