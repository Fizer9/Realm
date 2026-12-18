import {catalogIn,read,remember,transact} from './browser'
import {github} from './github'
import type {Catalog,Entry} from '../domain/catalog'
import type {Credentials,LinkStatus} from '../application/ports'
import {
  decode,digest,directories,encodeItem,encodePage,fromBase64,manifest,pack,pagePath,
  protection,toBase64,unpack,wire,wordsIn,type Bytes,type Document,
} from './wire'

type Base={oid:string;hash:string}
type Conflict={local?:Bytes;remote?:Bytes;before?:Base}
type State={
  repo:string;identity:string;fingerprint:string;lastSuccess:string|null
  base:Map<string,Base>;conflicts:Map<string,Conflict>
}
type Local={
  state:State;generation?:string;catalog:Catalog;pages:Map<string,Entry>;files:Map<string,Bytes>
}
type Remote=Awaited<ReturnType<typeof github>>

// Snapshot all stores together. Network and cryptography run outside IndexedDB.
async function snapshot():Promise<Local>{
  return transact('readonly',async tx=>{
    const store=tx.objectStore('catalog')
    const generation=await read<string|undefined>(store.get('generation'))
    const state=await read<State|undefined>(store.get('sync'))??{
      repo:'',identity:'',fingerprint:'',lastSuccess:null,base:new Map(),conflicts:new Map(),
    }
    const catalog=await catalogIn(tx)
    // Early browser builds stored furniture without timestamps. Persist the
    // first export time on connection so retransmission has a stable digest.
    const now=new Date().toISOString()
    const pages=new Map<string,Entry>()
    const files=new Map<string,Bytes>([['manifest.json',manifest]])
    for(const group of Object.keys(directories) as (keyof typeof directories)[]){
      for(const item of catalog[group]){
        item.updatedAt??=now
        item.createdAt??=item.updatedAt
        files.set('knowledge/'+directories[group]+'/'+item.id+'.json',encodeItem(item))
      }
    }
    const entries=await read<Entry[]>(tx.objectStore('pages').getAll())
    for(const entry of entries)pages.set(entry.meta.id,entry)
    for(const meta of catalog.pages){
      const entry=pages.get(meta.id)
      if(!entry)throw Error('Страница недоступна: '+meta.title)
      files.set(pagePath(meta.id),encodePage(entry))
    }
    const images=tx.objectStore('images')
    const keys=await read<string[]>(images.getAllKeys())
    const data=await read<string[]>(images.getAll())
    keys.forEach((key,index)=>files.set(key.slice(6),fromBase64(data[index])))
    return {generation,state,catalog,pages,files}
  })
}

function apply(tx:IDBTransaction,local:Local,path:string,doc:Document|null) {
  const {catalog,pages}=local
  if(doc?.kind==='manifest')return
  if(path.startsWith('attachments/')){
    const images=tx.objectStore('images')
    if(doc?.kind==='image')images.put(doc.data,'../../'+path)
    else images.delete('../../'+path)
    return
  }
  const id=path.slice(path.lastIndexOf('/')+1,path.lastIndexOf('.'))
  if(path.startsWith('knowledge/pages/')){
    const previous=pages.get(id)
    if(previous)remember(tx,previous)
    catalog.pages=catalog.pages.filter(item=>item.id!==id)
    catalog.trash=catalog.trash.filter(item=>item.id!==id)
    if(doc?.kind==='page'){
      tx.objectStore('pages').put(doc.entry,id)
      catalog.pages.push(doc.entry.meta)
    }else if(previous)catalog.trash.push(previous.meta)
    return
  }
  for(const group of Object.keys(directories) as (keyof typeof directories)[]){
    if(path.startsWith('knowledge/'+directories[group]+'/')){
      catalog[group]=catalog[group].filter(item=>item.id!==id)
      if(doc?.kind===group)catalog[group].push(doc.item)
    }
  }
}

async function commit(local:Local,updates=new Map<string,Document|null>()) {
  await transact('readwrite',async tx=>{
    const store=tx.objectStore('catalog')
    if(await read(store.get('generation'))!==local.generation)
      throw Error('Библиотека изменилась во время передачи. Повторите синхронизацию.')
    for(const [path,doc] of updates)apply(tx,local,path,doc)
    store.put(local.catalog,'library')
    store.put(local.state,'sync')
  })
}

function canonical(doc:Document) {
  switch(doc.kind){
    case 'manifest':return manifest
    case 'page':return encodePage(doc.entry)
    case 'image':return fromBase64(doc.data)
    default:return encodeItem(doc.item)
  }
}

async function status(local:Local):Promise<LinkStatus>{
  const {state,files}=local
  let pending=0
  for(const [path,bytes] of files){
    if(state.base.get(path)?.hash!==await digest(bytes))pending++
  }
  for(const path of state.base.keys())if(!files.has(path))pending++
  return {repo:state.repo,bound:!!state.identity,encrypted:!!state.fingerprint,pending,
    lastSuccess:state.lastSuccess,conflicts:[...state.conflicts.keys()],root:local.catalog.root}
}

async function synchronize(local:Local,remote:Remote,key:CryptoKey|null,connecting:boolean,upgrade=false) {
  const {files,state}=local
  const tree=await remote.snapshot(await remote.ref())
  // Another device may have already converted the repository. Authenticate all
  // sealed blobs before adopting its key, even when we have an old sync base.
  const converting=upgrade && tree.files.has('realms-v1/plain/manifest.json')
  const readKey=converting?null:key
  const prefix=readKey?'realms-v1/sealed/':'realms-v1/plain/'
  for(const name of tree.files.keys()){
    if(!name.startsWith(prefix))throw Error(!key && name.startsWith('realms-v1/sealed/')
      ?'Хранилище зашифровано. Включите шифрование с тем же ключом.'
      :'Режим шифрования не совпадает с репозиторием')
  }
  const manifestName=await wire('manifest.json',readKey)
  const manifestId=tree.files.get(manifestName)
  if((tree.files.size || state.base.size) && !manifestId)throw Error('В репозитории отсутствует манифест')
  if(connecting){
    if(manifestId){
      const file=await unpack(manifestName,await remote.blob(manifestId),key)
      decode(file.path,file.bytes)
    }
    await commit(local)
    return
  }

  const known=new Map<string,string>()
  if(!upgrade)for(const path of state.base.keys())known.set(await wire(path,key),path)
  const incoming=new Map<string,{base:Base;doc?:Document}>()
  const changes=new Map<string,Bytes|null>()
  const converted=new Map<string,Base>()
  for(const [name,oid] of tree.files){
    const path=known.get(name)
    const previous=path && state.base.get(path)
    if(path && previous && previous.oid===oid){
      incoming.set(path,{base:previous})
      continue
    }
    const file=await unpack(name,await remote.blob(oid),readKey)
    const doc=decode(file.path,file.bytes)
    const hash=await digest(canonical(doc))
    const base={oid,hash}
    incoming.set(file.path,{base,doc})
    if(converting){
      // Stage one atomic tree change. Preserve the original bytes (including
      // Windows metadata) unless a local edit supersedes them below.
      const sealed=await wire(file.path,key)
      changes.set(name,null)
      changes.set(sealed,await pack(file.path,file.bytes,key))
      converted.set(sealed,base)
    }
  }

  const paths=new Set([...files.keys(),...state.base.keys(),...incoming.keys()])
  const updates=new Map<string,Document|null>()
  const outgoing=new Map<string,{name:string;hash?:string}>()
  state.conflicts.clear()
  for(const path of paths){
    const bytes=files.get(path)
    const hash=bytes && await digest(bytes)
    const before=state.base.get(path)
    const other=incoming.get(path)
    const localChanged=hash!==before?.hash
    // Re-encryption changes every Git object ID, even for unchanged content.
    const remoteChanged=upgrade?other?.base.hash!==before?.hash:other?.base.oid!==before?.oid
    if(localChanged && remoteChanged && hash!==other?.base.hash){
      state.conflicts.set(path,{local:bytes,remote:other?.doc && canonical(other.doc),before:other?.base})
      continue
    }
    if(localChanged && !remoteChanged){
      if(bytes)decode(path,bytes)
      const name=await wire(path,key)
      if(converting && !bytes)changes.delete(name)
      else changes.set(name,bytes?await pack(path,bytes,key):null)
      outgoing.set(path,{name,hash})
      continue
    }
    if(remoteChanged && hash!==other?.base.hash)updates.set(path,other?.doc??null)
    if(other)state.base.set(path,other.base)
    else state.base.delete(path)
  }
  if(changes.size){
    await remote.publish(tree,changes)
    // Includes the remote side of any unresolved conflicts.
    for(const [name,base] of converted){
      const oid=tree.files.get(name)
      if(oid)base.oid=oid
    }
    for(const [path,{name,hash}] of outgoing){
      if(hash)state.base.set(path,{hash,oid:tree.files.get(name)!})
      else state.base.delete(path)
    }
  }
  if(!state.conflicts.size)state.lastSuccess=new Date().toISOString()
  await commit(local,updates)
}

function preview(path:string,bytes?:Bytes) {
  if(!bytes)return null
  const doc=decode(path,bytes)
  if(doc.kind==='page')return doc.entry
  return {body:doc.kind==='image'?'PNG · '+bytes.length+' байт':new TextDecoder().decode(bytes)}
}

async function resolve(local:Local,path:string,conflict:Conflict,choice:string,body:string) {
  const {state,files}=local
  const current=files.get(path)
  if((current && await digest(current))!==(conflict.local && await digest(conflict.local)))
    throw Error('Локальная версия изменилась. Повторите синхронизацию.')
  const updates=new Map<string,Document|null>()
  const other=conflict.remote && decode(path,conflict.remote)
  if(choice==='remote'||(choice==='both'&&!current)){
    updates.set(path,other??null)
  }else if(choice==='merge'||(choice==='both'&&other)){
    const doc=choice==='merge' && current?decode(path,current):other
    if(doc?.kind!=='page')throw Error('Для объединения выберите страницу')
    const {entry}=doc
    if(choice==='both'){
      entry.meta.id=crypto.randomUUID()
      entry.meta.title+=' (удалённая копия)'
    }else{
      entry.body=body
      entry.meta.words=entry.words=wordsIn(body)
    }
    entry.meta.updatedAt=new Date().toISOString()
    entry.meta.revision++
    const target=pagePath(entry.meta.id)
    updates.set(target,decode(target,encodePage(entry)))
  }else if(choice!=='local' && choice!=='both')throw Error('Выберите версию')
  if(conflict.before)state.base.set(path,conflict.before)
  else state.base.delete(path)
  state.conflicts.delete(path)
  await commit(local,updates)
}

export async function syncOperation(op:string,args:Record<string,unknown>){
  if(op==='newKey')return toBase64(crypto.getRandomValues(new Uint8Array(32)))
  if(op==='status'){
    const unbound=await transact('readonly',async tx=>{
      if(await read(tx.objectStore('catalog').getKey('sync')))return
      const catalog=await catalogIn(tx)
      const images=await read<number>(tx.objectStore('images').count())
      const pending=1+catalog.cases.length+catalog.shelves.length+catalog.books.length+catalog.pages.length+images
      return {repo:'',bound:false,encrypted:false,pending,lastSuccess:null,conflicts:[],root:catalog.root}
    })
    if(unbound)return unbound
  }
  const local=await snapshot()
  const {state}=local
  if(op==='status')return status(local)
  if(op==='conflict'||op==='resolve'){
    const path=String(args.path)
    const conflict=state.conflicts.get(path)
    if(!conflict)throw Error('Конфликт уже разрешён')
    if(op==='conflict')return {local:preview(path,conflict.local),remote:preview(path,conflict.remote)}
    return resolve(local,path,conflict,String(args.choice),String(args.body??''))
  }
  const credentials=args as Credentials
  if(!state.identity && op!=='connect')throw Error('Сначала подключите репозиторий')
  const {key,fingerprint}=await protection(credentials.encrypted,credentials.key)
  const remote=await github(credentials.repo,credentials.token)
  if(op==='enableEncryption'){
    if(!key || state.fingerprint || state.identity!==remote.identity)
      throw Error('Для перехода выберите привязанный незашифрованный репозиторий и укажите ключ')
    state.fingerprint=fingerprint
    return synchronize(local,remote,key,false,true)
  }
  if(state.identity && (state.identity!==remote.identity || state.fingerprint!==fingerprint))
    throw Error('Проверьте привязанный репозиторий, режим и ключ')
  Object.assign(state,{repo:remote.repo,identity:remote.identity,fingerprint})
  if(op==='connect'||op==='sync')return synchronize(local,remote,key,op==='connect')
  const path=pagePath(String(args.id))
  const name=await wire(path,key)
  if(op==='remoteHistory')return remote.history(name)
  const snapshotAt=await remote.snapshot(String(args.commit))
  const oid=snapshotAt.files.get(name)
  if(!oid)throw Error('Страница удалена в этой версии')
  const file=await unpack(name,await remote.blob(oid),key)
  return preview(file.path,file.bytes)
}
