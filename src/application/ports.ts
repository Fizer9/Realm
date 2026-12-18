import type {Catalog, Entry, Meta} from '../domain/catalog'
import type {Item, Kind, Place} from '../domain/collection'

export type Credentials = {repo:string;token:string;encrypted:boolean;key:string}
export type LinkStatus = {repo:string;bound:boolean;encrypted:boolean;pending:number;lastSuccess:string|null;conflicts:string[];root:string}

export type NewPage = {book:string; title:string; parent?:string; body?:string}
export type Draft = {title:string; body:string}
type Version = {id:string; etag:string}
type Furniture = {kind:Kind; title:string; place:Place}
export type WriteItem = Furniture & (Version | {createId:string})
export type Versions = {id:string; date:string}[]
type Preview = {body:string; meta?:Meta} | null
export type Pair = {local:Preview; remote:Preview}

export interface CollectionRepository {
  list():Promise<Catalog>
  put(item:WriteItem):Promise<Item>
  remove(item:Furniture & Version):Promise<void>
  newPage(page:NewPage):Promise<Meta>
}

export interface PageRepository {
  open(page:{id:string}):Promise<Entry>
  save(page:Version & Draft):Promise<Entry>
  history(page:{id:string}):Promise<Entry[]>
  toggleLink(link:Version & {target:string}):Promise<Entry>
  deletePage(page:Version):Promise<void>
  undelete(page:{id:string}):Promise<void>
  attach(image:{data:string}):Promise<string>
  image(image:{src:string}):Promise<string>
}

export interface SyncRepository {
  status():Promise<LinkStatus>
  connect(credentials:Credentials):Promise<void>
  sync(credentials:Credentials):Promise<void>
  enableEncryption(credentials:Credentials):Promise<void>
  newKey():Promise<string>
  conflict(file:{path:string}):Promise<Pair>
  resolve(resolution:{path:string; choice:string; body:string}):Promise<void>
  remoteHistory(page:Credentials & {id:string}):Promise<Versions>
  remoteVersion(version:Credentials & {id:string; commit:string}):Promise<Entry>
}

export type LibraryRepository = CollectionRepository & PageRepository & SyncRepository
