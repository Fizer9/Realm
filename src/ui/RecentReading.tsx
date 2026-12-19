import {useEffect} from 'react'
import type {Catalog} from '../domain/catalog'
import {defaults} from '../domain/collection'
import {preference} from '../system/preferences'
import {useLibrary, useLibraryState} from './library'
import {Icon} from './Icon'

export function recentReading(catalog:Catalog|null){
  const id=preference('lastPage')
  if(!id||!catalog)return
  const page=catalog.pages.find(p=>p.id===id)
  const book=page&&catalog.books.find(b=>b.id===page.grimoireId)
  if(page&&book)return {book,page}
}

export function RecentReading({open}:{open:(id:string)=>void}){
  const library=useLibrary()
  const {catalog}=useLibraryState()
  useEffect(()=>{
    // Only warm an existing reader's catalog. The Library owns retries and error reporting.
    if(!catalog&&preference('lastPage'))void library.list().catch(()=>{})
  },[library,catalog])
  const recent=recentReading(catalog)
  if(!recent)return null
  const {book,page}=recent
  const appearance=book.place.appearance??defaults
  return <button className="resume-reading" onClick={()=>open(page.id)}>
    <span aria-hidden="true" className="mini-cover" style={{backgroundColor:appearance.binding,color:appearance.trim}}>
      <svg viewBox="0 0 48 68" fill="none" stroke="currentColor">
        <circle cx="24" cy="34" r="16"/><circle cx="24" cy="34" r="14"/>
        <path d="M24 3v62 M3 34h42 M11 21l26 26M37 21 11 47M4 10V4h6m28 0h6v6M4 58v6h6m28 0h6v-6"/>
        <path fill="currentColor" d="M24 10l3 21 11 3-11 3-3 21-3-21-11-3 11-3Z"/>
      </svg>
    </span>
    <span><small>Продолжить чтение</small><strong>{book.title}</strong>
      {page.title!==book.title&&<span>{page.title}</span>}</span>
    <Icon name="next"/>
  </button>
}
