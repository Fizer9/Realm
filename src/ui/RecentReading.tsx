import {useEffect} from 'react'
import type {Catalog} from '../domain/catalog'
import {BookBinding} from './Binding'
import {bookContext} from './collectionLabels'
import {preference} from '../system/preferences'
import {useLibrary, useLibraryState} from './library'
import {Icon} from './Icon'

export function recentReading(catalog:Catalog|null){
  const id=preference('lastPage')
  if(!id||!catalog)return
  const page=catalog.pages.find(p=>p.id===id)
  const book=page&&catalog.books.find(b=>b.id===page.grimoireId)
  if(page&&book)return {book,page,...bookContext(catalog,book)}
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
  const {book,page,series,path}=recent
  return <button className="resume-reading" onClick={()=>open(page.id)}>
    <span className="mini-cover"><BookBinding book={book} series={series} cover/></span>
    <span className="resume-details"><small>Недавняя запись</small><strong>{book.title}</strong>
      {page.title!==book.title&&<span>{page.title}</span>}
      <span title={path}>{path}</span>
    </span>
    <Icon name="next"/>
  </button>
}
