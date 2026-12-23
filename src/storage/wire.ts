import type { Entry, Meta } from '../domain/catalog'
import {validFinish} from '../domain/appearance'
import {validArtwork} from './artwork'
import { forms, heights, materials, sizes, type Item } from '../domain/collection'
import { parse } from '../formats/markdown'
import type { JSONContent } from '@tiptap/react'

export type Bytes = Uint8Array<ArrayBuffer>
export const utf8 = (value:string) => new TextEncoder().encode(value)
const text = (bytes:Bytes) => new TextDecoder('utf-8',{fatal:true}).decode(bytes)
export const manifest = utf8('{"schemaVersion":1,"format":"realms-of-mastery"}\n')
export const directories = { cases:'bookcases', shelves:'shelves', books:'grimoires' } as const
export const pagePath = (id:string) => 'knowledge/pages/'+id+'.md'

export function toBase64(bytes:Bytes) {
  const chunks:string[]=[]
  for(let i=0;i<bytes.length;i+=16384) chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)))
  return btoa(chunks.join(''))
}
export function fromBase64(value:string):Bytes {
  return Uint8Array.from(atob(value), ch=>ch.charCodeAt(0))
}
export async function digest(bytes:Bytes) {
  const data=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(data), b=>b.toString(16).padStart(2,'0')).join('')
}

export async function protection(encrypted:boolean, secret:string) {
  if(!encrypted) return {key:null, fingerprint:''}
  if(!/^[A-Za-z0-9+/]{43}=$/.test(secret.trim()))throw Error('Введите 256-битный ключ Base64')
  const raw=fromBase64(secret.trim())
  if(raw.length!==32) throw Error('Введите 256-битный ключ Base64')
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  return {key, fingerprint:await digest(raw)}
}

export async function wire(path:string,key:CryptoKey|null) {
  return key ? 'realms-v1/sealed/'+await digest(utf8(path))+'.bin' : 'realms-v1/plain/'+path
}

function join(...parts:Bytes[]) {
  const result=new Uint8Array(parts.reduce((n,p)=>n+p.length,0))
  let offset=0
  for(const part of parts){result.set(part,offset);offset+=part.length}
  return result
}

// Windows CNG stores RMG1 | nonce | tag | ciphertext. Web Crypto appends the tag.
export async function pack(path:string,bytes:Bytes,key:CryptoKey|null) {
  if(!key) return bytes
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const additionalData=utf8('realms-storage-v1/'+await wire(path,key))
  const payload=join(utf8(path+'\0'),bytes)
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,payload))
  return join(utf8('RMG1'),iv,cipher.slice(-16),cipher.slice(0,-16))
}

export async function unpack(name:string,data:Bytes,key:CryptoKey|null) {
  let path=name.slice('realms-v1/plain/'.length)
  let bytes=data
  if(key) {
    if(data.length<33 || text(data.slice(0,4))!=='RMG1') throw Error('Повреждён зашифрованный файл')
    const iv=data.slice(4,16), additionalData=utf8('realms-storage-v1/'+name)
    const cipher=join(data.slice(32),data.slice(16,32))
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData},key,cipher)
      .catch(()=>{throw Error('Неверный ключ или повреждённый файл')})
    const payload=new Uint8Array(plain)
    const end=payload.indexOf(0)
    if(end<1) throw Error('В файле отсутствует путь')
    path=text(payload.slice(0,end))
    bytes=payload.slice(end+1)
  }
  if(await wire(path,key)!==name) throw Error('Неверный путь файла')
  return {path,bytes}
}

export const uuid=(id:unknown)=>typeof id==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
const validDate=(v:string)=>typeof v==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(v) && Number.isFinite(Date.parse(v))
function metadata(item:Item|Meta) {
  if(!item.updatedAt)throw Error('Отсутствует дата изменения')
  const updatedAt=item.updatedAt
  const common={id:item.id,title:item.title,revision:item.revision,createdAt:item.createdAt??updatedAt,updatedAt,tags:item.tags??[]}
  if('place' in item) return {...common,schemaVersion:3,place:item.place,parentId:item.parentId??null,
    ...(item.links?.length?{links:item.links}:{})}
  return {...common,schemaVersion:1,grimoireId:item.grimoireId,parentId:item.parentId??null,
    ...(item.links?.length?{links:item.links}:{})}
}
export function encodeItem(item:Item) {
  return utf8(JSON.stringify(metadata(item),null,2))
}
export function encodePage(entry:Entry) {
  const pairs=Object.entries(metadata(entry.meta)).sort(([a],[b])=>a<b?-1:1)
  return utf8('---\n'+pairs.map(([k,v])=>k+': '+JSON.stringify(v)).join('\n')+'\n---\n'+entry.body)
}
function scalar(value:string) {
  try{return JSON.parse(value)}
  catch {
    if(!value || '!&*|>[{"\''.includes(value[0]) || value.includes(' #'))throw Error('Неизвестный формат YAML')
    return value
  }
}
function markdown(source:string) {
  const normalized=source.replaceAll('\r\n','\n')
  const end=normalized.indexOf('\n---\n',4)
  if(!normalized.startsWith('---\n') || end<0) throw Error('Нет заголовка страницы')
  const lines=normalized.slice(4,end).split('\n')
  const fields:Record<string,unknown>=Object.create(null)
  for(let i=0;i<lines.length;i++) {
    const pos=lines[i].indexOf(':')
    const name=lines[i].slice(0,pos), value=lines[i].slice(pos+1).trim()
    if(pos<1 || Object.hasOwn(fields,name)) throw Error('Повреждён заголовок страницы')
    if(name==='tags' && !value) {
      const tags=[]
      while(lines[i+1]?.startsWith('  - ')) tags.push(scalar(lines[++i].slice(4)))
      fields.tags=tags
    } else fields[name]=scalar(value)
  }
  return {fields,body:normalized.slice(end+5)}
}
export function wordsIn(body:string) {
  const collect=(node:JSONContent):string=>node.text??node.content?.map(collect).join(' ')??''
  let source=body
  // Desktop pages may contain Markdown only the raw editor can open.
  try{source=collect(parse(body))}catch{/* Count the original source. */}
  return source.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length??0
}
export function validatePlace(dir:string,place:Item['place']) {
  if(!place || typeof place.order!=='string' || !/^[0-9a-f]{1,4096}$/.test(place.order) || place.order.endsWith('0'))return false
  const revisions=place.trashedPages
  if(revisions!==undefined && (dir!=='grimoires'||place.appearance?.form==='volumes'||!revisions||
    typeof revisions!=='object'||Array.isArray(revisions)||Object.entries(revisions).some(([id,n])=>!uuid(id)||!Number.isSafeInteger(n)||n<1)))return false
  if(dir==='bookcases')return place.parent===null && materials.includes(place.theme!) && (!place.size||sizes.includes(place.size))
  if(!uuid(place.parent))return false
  if(dir==='shelves')return true
  const a=place.appearance
  return !!a && forms.includes(a.form) && heights.includes(a.height) && validFinish(a) && ['auto','manual'].includes(a.thickness) &&
    Number.isInteger(a.manualWidth) && a.manualWidth>=16 && a.manualWidth<=80 &&
    typeof a.description==='string' && utf8(a.description).length<=8192 &&
    [a.author,a.subtitle].every(s=>s==null||typeof s==='string'&&Array.from(s).length<=160) &&
    (a.artwork==null||validArtwork(a.artwork)) &&
    (a.form==='volume'?Number.isInteger(place.volumeNumber) && (place.volumeNumber??0)>0 && (place.volumeNumber??0)<=4294967295:place.volumeNumber==null)
}

export type Document = {kind:'manifest'} | {kind:'image';data:string} | {kind:'page';entry:Entry} |
  {kind:keyof typeof directories;item:Item}

export function decode(path:string,bytes:Bytes):Document {
  const invalid=Error('Неподдерживаемый файл библиотеки: '+path)
  if(bytes.length>4*1024*1024)throw invalid
  if(path==='manifest.json'){
    const value=JSON.parse(text(bytes))
    if(value?.schemaVersion!==1 || value.format!=='realms-of-mastery' || Object.keys(value).length!==2)throw invalid
    return {kind:'manifest'}
  }
  const match=/^(?:knowledge\/(pages|bookcases|shelves|grimoires)|attachments)\/([a-f0-9-]+)\.(png|md|json)$/.exec(path)
  if(!match || !uuid(match[2]))throw invalid
  const [,dir,id,ext]=match
  if(!dir){
    if(ext!=='png'||toBase64(bytes.slice(0,8))!=='iVBORw0KGgo=')throw invalid
    return {kind:'image',data:toBase64(bytes)}
  }
  const page=dir==='pages'
  if(ext!==(page?'md':'json'))throw invalid
  const {fields,body}=page?markdown(text(bytes)):{fields:JSON.parse(text(bytes)),body:''}
  const allowed=['id','title','revision','createdAt','updatedAt','tags','links','parentId','grimoireId','schemaVersion','place']
  if(!fields || fields.id!==id || typeof fields.title!=='string' || utf8(fields.title).length>1024 ||
    (!fields.title.trim() && !(dir==='shelves' && fields.title==='')) ||
    !Number.isSafeInteger(fields.revision) || fields.revision<1 || !validDate(fields.createdAt) || !validDate(fields.updatedAt) ||
    Object.keys(fields).some(k=>!allowed.includes(k)) ||
    (fields.tags!==undefined && (!Array.isArray(fields.tags)||!fields.tags.every((tag:unknown)=>typeof tag==='string'))) ||
    (fields.links!==undefined && (!Array.isArray(fields.links)||!fields.links.every(uuid))) ||
    (fields.parentId!=null&&!uuid(fields.parentId)))throw invalid
  const etag=crypto.randomUUID()
  if(page) {
    if(fields.schemaVersion!==1 || !uuid(fields.grimoireId) || fields.place!=null)throw invalid
    delete fields.place
    const words=wordsIn(body)
    return {kind:'page',entry:{meta:{...fields,words},body,words,etag}}
  }
  if(![1,2,3].includes(fields.schemaVersion)||fields.grimoireId!=null||!validatePlace(dir,fields.place))throw invalid
  const kind=dir==='bookcases'?'cases':dir==='shelves'?'shelves':'books'
  return {kind,item:{...fields,etag}}
}
