import type {Catalog,Entry,Meta} from '../domain/catalog'
import type {Item,Kind,Place} from '../domain/collection'
import {checkPageOwner, checkPlacement, existingCreation, groups, removeContainer, splitCollection, togglePageLink} from '../domain/catalog'
import {directories, utf8, uuid, validatePlace, wordsIn} from './wire'

function openLibrary():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('realm-library',1)
    request.onupgradeneeded=()=>{
      const db=request.result
      db.createObjectStore('catalog')
      db.createObjectStore('pages')
      db.createObjectStore('versions')
      db.createObjectStore('images')
    }
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>resolve(request.result)
  })
}

export function read<T>(request:IDBRequest):Promise<T>{
  return new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}

// Read and check the latest revision inside the same transaction as the write.
// IndexedDB serializes overlapping writers, including other tabs.
export async function transact<T>(mode:IDBTransactionMode,run:(transaction:IDBTransaction)=>Promise<T>){
  const db=await openLibrary()
  try{
    const transaction=db.transaction(['catalog','pages','versions','images'],mode)
    const committed=new Promise<void>((resolve,reject)=>{
      transaction.oncomplete=()=>resolve()
      transaction.onabort=()=>reject(transaction.error??Error('Сохранение прервано'))
    })
    try{
      const result=await run(transaction)
      if(mode==='readwrite')transaction.objectStore('catalog').put(crypto.randomUUID(),'generation')
      await committed
      return result
    }catch(error){
      try{transaction.abort()}catch{/* Already aborted by IndexedDB. */}
      await committed.catch(()=>{})
      throw error
    }
  }finally{db.close()}
}

export async function browserLibrary(op:string,args:Record<string,unknown>){
  if(['status','connect','sync','enableEncryption','newKey','resolve','conflict','remoteHistory','remoteVersion'].includes(op)){
    const {syncOperation}=await import('./browserSync')
    return syncOperation(op,args)
  }
  const mode=['list','image','open','history'].includes(op)?'readonly':'readwrite'
  return transact(mode,tx=>operate(tx,op,args))
}

export async function catalogIn(transaction:IDBTransaction):Promise<Catalog>{
  return await read<Catalog|undefined>(transaction.objectStore('catalog').get('library'))??
    {cases:[],shelves:[],books:[],pages:[],trash:[],root:'В этом браузере'}
}

export function remember(transaction:IDBTransaction,entry:Entry){
  transaction.objectStore('versions').put(entry,[entry.meta.id,entry.meta.revision,entry.etag])
}

async function operate(transaction:IDBTransaction,op:string,args:Record<string,unknown>){
  const id=String(args.id??''),title=String(args.title??'').trim()
  if(op==='save'||op==='newPage'||(op==='furniture'&&!args.remove)){
    const unnamedShelf=op==='furniture'&&args.kind==='shelf'&&!title
    if(!unnamedShelf && (!title||utf8(String(args.title)).length>1024))throw Error('Введите название длиной до 1024 байт')
  }
  const images=transaction.objectStore('images')
  if(op==='image')return read<string>(images.get(String(args.src)))
  if(op==='attach'){
    const path='../../attachments/'+crypto.randomUUID()+'.png'
    images.add(String(args.data),path)
    return path
  }
  const versions=transaction.objectStore('versions')
  if(op==='history'){
    const range=IDBKeyRange.bound([id,0],[id,Infinity])
    return (await read<Entry[]>(versions.getAll(range))).reverse()
  }
  const store=transaction.objectStore('catalog')
  const catalog=await catalogIn(transaction)
  const pages=transaction.objectStore('pages')
  const entry=id&&op!=='furniture'?await read<Entry|undefined>(pages.get(id)):undefined
  const saveCatalog=()=>store.put(catalog,'library')
  const live=catalog.pages.some(page=>page.id===id)
  function revise(previous:Entry,meta:Meta,body=previous.body){
    remember(transaction,previous)
    const next={meta,body,words:meta.words??previous.words,etag:crypto.randomUUID()}
    pages.put(next,id)
    catalog.pages=catalog.pages.map(page=>page.id===id?meta:page)
    saveCatalog()
    return next
  }
  switch(op){
    case 'list':return catalog
    case 'furniture':{
      const kind=args.kind as Kind
      const group=groups[kind]
      const items=catalog[group], old=items.find(i=>i.id===id)
      if(id && (!old || old.etag!==args.etag))throw Error('Предмет был изменён')
      if(args.remove){
        catalog[group]=removeContainer(catalog,kind,id)
        saveCatalog()
        return null
      }
      const now=new Date().toISOString()
      const item:Item={...old,id:id||String(args.createId??crypto.randomUUID()),title,revision:(old?.revision??0)+1,
        createdAt:old?.createdAt??now,updatedAt:now,etag:crypto.randomUUID(),place:structuredClone(args.place as Place)}
      if(!uuid(item.id) || !validatePlace(directories[group],item.place))throw Error('Некорректное размещение')
      checkPlacement(catalog,kind,item.place,old)
      const existing=!old && existingCreation(items,item)
      if(existing)return existing
      if(old && group==='books' && old.place.appearance?.form!=='volumes' && item.place.appearance?.form==='volumes'){
        const {group:collection,volume}=splitCollection(item,crypto.randomUUID(),crypto.randomUUID())
        items[items.indexOf(old)]=volume
        items.push(collection)
        saveCatalog()
        return collection
      }
      if(old)items.splice(items.indexOf(old),1,item);else items.push(item)
      saveCatalog()
      return item
    }
    case 'newPage':{
      const book=String(args.book)
      const parent=typeof args.parent==='string'?args.parent:undefined
      checkPageOwner(catalog,book,parent)
      const body=String(args.body??''),words=wordsIn(body)
      const now=new Date().toISOString()
      const meta:Meta={id:crypto.randomUUID(),title,grimoireId:book,parentId:parent,revision:1,createdAt:now,updatedAt:now,words}
      catalog.pages.push(meta)
      pages.add({meta,body,etag:crypto.randomUUID(),words},meta.id)
      saveCatalog()
      return meta
    }
    case 'open':
      if(!entry||!live)throw Error('Страница недоступна')
      return entry
    case 'save':{
      if(!entry || !live || entry.etag!==args.etag)throw Error('Страница была изменена')
      const body=String(args.body)
      const words=wordsIn(body)
      const meta={...entry.meta,title,words,revision:entry.meta.revision+1,updatedAt:new Date().toISOString()}
      return revise(entry,meta,body)
    }
    case 'toggleLink':{
      const target=String(args.target)
      if(!entry||!live||entry.etag!==args.etag)throw Error('Проверьте записи и повторите')
      const links=togglePageLink(entry.meta,target,catalog.pages)
      return revise(entry,{...entry.meta,revision:entry.meta.revision+1,updatedAt:new Date().toISOString(),links})
    }
    case 'delete':
      if(!entry||!live||entry.etag!==args.etag)throw Error('Страница была изменена')
      catalog.trash.push(entry.meta)
      catalog.pages=catalog.pages.filter(page=>page.id!==id)
      saveCatalog()
      return null
    case 'undelete':
      if(!entry||!catalog.trash.some(page=>page.id===id))throw Error('Страница уже восстановлена')
      catalog.trash=catalog.trash.filter(page=>page.id!==id)
      catalog.pages.push(entry.meta)
      saveCatalog()
      return null
    default:throw Error('Эта операция доступна в Windows-приложении')
  }
}
