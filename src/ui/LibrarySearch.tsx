import {useEffect,useMemo,useReducer,useRef,useState} from 'react'
import type {Catalog,Meta} from '../domain/catalog'
import {setPreference} from '../system/preferences'
import {recentReading} from './RecentReading'
import {escapeLayers,useEscape} from '../navigation/useSpaces'
import {bookContext,pageLabels} from './collectionLabels'
import {bookKind} from './BookSummary'
import {BookBinding} from './Binding'
import type {Item} from '../domain/collection'

type Result=ReturnType<typeof bookContext>&{book:Item;page?:Meta}
function ResultLabel({result,highlight,resume=false}:{result:Result;highlight?:RegExp;resume?:boolean}){
  const {book,page,path,series}=result
  const title=page?.title??book.title
  const detail=page&&title!==book.title?book.title+' · '+path:path
  return <>
    <BookBinding book={book} series={series} cover/>
    <span className="result-label">
      <span className="result-kind">{resume?'Продолжить':page?pageLabels(book).kind:bookKind(book)}</span>
      <strong>{highlight?title.split(highlight).map((part,index)=>index%2?<mark key={index}>{part}</mark>:part):title}</strong>
      <small>{detail}</small>
    </span>
  </>
}

type Props={data:Catalog;active:boolean;select:(book:string,page?:string)=>Promise<void>}
export function LibrarySearch({data,active,select}:Props){
  const [query,setQuery]=useState(''),[hints,setHints]=useState(false)
  const searchInput=useRef<HTMLInputElement>(null)
  const searchDismiss=useRef<number>(undefined)
  useEffect(()=>()=>clearTimeout(searchDismiss.current),[])
  function open(book:string,page?:string){
    setHints(false)
    setQuery('')
    void select(book,page)
  }
  const q=query.trim()
  const highlight=useMemo(()=>q?new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`,'iu'):undefined,[q])
  const searchOpen=hints&&active&&(!!q||!!data.books.length)
  const matches=useMemo(()=>{
    if(!searchOpen)return []
    const byBook=new Map<string,Meta[]>()
    for(const page of data.pages){
      if(!page.grimoireId)continue
      const group=byBook.get(page.grimoireId)??[]
      group.push(page);byBook.set(page.grimoireId,group)
    }
    return data.books.flatMap(b=>{
      const pages=byBook.get(b.id)??[]
      const base={book:b,...bookContext(data,b)}
      const rows:Result[]=[]
      if(!highlight||highlight.test(b.title))rows.push(base)
      if(highlight)for(const page of pages){
        if(pages.length===1&&page.title===b.title)continue
        if(highlight.test(page.title))rows.push({...base,page})
      }
      return rows
    })
  },[searchOpen,data,highlight])
  const recent=searchOpen&&!q?recentReading(data):undefined
  useEffect(()=>{
    if(!active)return
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
        e.preventDefault()
        searchInput.current?.focus()
        setHints(true)
      }
    }
    document.addEventListener('keydown',shortcut)
    return ()=>document.removeEventListener('keydown',shortcut)
  },[active])
  const [,refreshRecent]=useReducer(n=>n+1,0)
  function searchKeys(e:React.KeyboardEvent<HTMLDivElement>){
    if(e.nativeEvent.isComposing)return
    if(!searchOpen){if(e.key==='ArrowDown')setHints(true);return}
    const rows=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.search-results button[data-result]'))
    if(!rows.length)return
    const current=rows.indexOf(e.target as HTMLButtonElement)
    if(e.key==='Enter'&&e.target===searchInput.current){e.preventDefault();rows[0].click()}
    if(current>=0&&(e.key==='Home'||e.key==='End')){
      e.preventDefault()
      rows[e.key==='Home'?0:rows.length-1].focus()
    }
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const next=current+(e.key==='ArrowDown'?1:-1)
      if(next===-1)searchInput.current?.focus()
      else rows[next<0?rows.length-1:next%rows.length].focus()
    }
  }
  useEscape('library',()=>{
    if(!searchOpen)return
    if(document.activeElement?.closest('.search-results'))searchInput.current?.focus()
    setHints(false)
    return true
  },escapeLayers.view)
  return <div className="library-search" onKeyDown={searchKeys} onFocus={()=>clearTimeout(searchDismiss.current)} onBlur={e=>{
        if(e.currentTarget.contains(e.relatedTarget))return
        clearTimeout(searchDismiss.current)
        searchDismiss.current=window.setTimeout(()=>setHints(false),120)
      }}>
        <label><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="8" r="5.5"/><path d="m12 12 5.5 5.5"/></svg><input type="text" inputMode="search" onClick={()=>setHints(true)} ref={searchInput} aria-label="Поиск по библиотеке" aria-expanded={searchOpen} placeholder="Поиск и список книг" value={query} onFocus={()=>setHints(true)} onChange={e=>{setQuery(e.target.value);setHints(true)}}/></label>
        {query&&<button className="clear-query" aria-label="Очистить поиск" onClick={()=>{setQuery('');searchInput.current?.focus()}}>×</button>}
        <p className="sr-only" role="status">{searchOpen?(matches.length?`Найдено: ${matches.length}`:'Совпадений нет'):''}</p>
        {searchOpen&&<div className="search-results">
          {recent&&<div className="resume-row">
            <button data-result onClick={()=>open(recent.book.id,recent.page.id)}><ResultLabel result={recent} resume/></button>
            <button aria-label="Убрать из недавних" onClick={()=>{setPreference('lastPage',null);refreshRecent();searchInput.current?.focus()}}>×</button>
          </div>}
          {!q&&<h4>Все книги</h4>}
          {matches.length?matches.map(result=><button data-result key={result.page?.id??result.book.id} onClick={()=>open(result.book.id,result.page?.id)}>
            <ResultLabel result={result} highlight={highlight}/>
          </button>):<p aria-hidden="true">Совпадений нет</p>}</div>}
      </div>
}
