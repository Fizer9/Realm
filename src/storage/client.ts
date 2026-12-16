import { invoke } from '@tauri-apps/api/core'

export const desktop = () => '__TAURI_INTERNALS__' in window
import type { Item } from './collection'
export type Meta = {id:string; title:string; revision:number; updatedAt:string; grimoireId?:string; etag?:string;words?:number;links?:string[];parentId?:string;createdAt?:string;tags?:string[]}
export type Credentials = {repo:string;token:string;encrypted:boolean;key:string}
export type Entry = {meta:Meta; body:string; etag:string;words:number}
export type Catalog = {cases:Item[];shelves:Item[];books:Item[];pages:Meta[];trash:Meta[];root:string}
export type LinkStatus = {repo:string;bound:boolean;encrypted:boolean;pending:number;lastSuccess:string|null;conflicts:string[];root:string}
export async function library<T>(op:string,args:Record<string,unknown>={}):Promise<T>{
  const result=desktop()
    ? await invoke<T>('library',{op,args})
    : await (await import('./browser')).browserLibrary(op,args)
  if(['furniture','newPage','save','toggleLink','delete','undelete','attach','resolve'].includes(op)){
    window.dispatchEvent(new Event('realm-library-change'))
  }
  return result as T
}
export const problem = (e:unknown) => e instanceof Error ? e.message : String(e)
export async function importPng(file:File) {
  if (file.size>4*1024*1024) throw Error('Размер PNG должен быть до 4 МиБ')
  const data = await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(Error('Не удалось прочитать изображение'))
    reader.onload=()=>resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(file)
  })
  return library<string>('attach',{data})
}

