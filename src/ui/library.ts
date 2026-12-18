import {createContext, useContext, useSyncExternalStore} from 'react'
import type {Library} from '../application/library'

export const LibraryContext = createContext<Library | null>(null)

export function useLibrary() {
  const library = useContext(LibraryContext)
  if (!library) throw Error('Library provider missing')
  return library
}

export const problem = (e:unknown) => e instanceof Error ? e.message : String(e)
export async function importPng(file:File, library:Library) {
  if (file.size>4*1024*1024) throw Error('Размер PNG должен быть до 4 МиБ')
  const data = await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(Error('Не удалось прочитать изображение'))
    reader.onload=()=>resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(file)
  })
  return library.attach({data})
}

export function useLibraryState(){
  const library=useLibrary()
  return useSyncExternalStore(library.subscribe,library.snapshot)
}

export async function copyText(text:string){
  try{await navigator.clipboard.writeText(text);return true}
  catch{return false}
}
