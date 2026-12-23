import {useLayoutEffect,useRef,useState} from 'react'
import {Icon} from './Icon'
import {contents,type Meta} from '../domain/catalog'
import {type Appearance,type Item} from '../domain/collection'
import {parse} from '../formats/markdown'
import {BookBinding} from './Binding'
import {Grimoire} from './Grimoire'
import {pageLabels} from './collectionLabels'
import type {usePageDraft} from './usePageDraft'

type Props={
  selected:Item;series?:Appearance;pages:Meta[];draft:ReturnType<typeof usePageDraft>;busy:boolean;showToc:boolean;focusMode:boolean
  open:(id:string)=>void;create:()=>void;links:()=>void;onPaperClick:()=>void
}

function BookContents({selected,series,pages,draft,busy,open,create,links}:Props){
  const {entry,title}=draft
  const thematic=selected.place.appearance?.form==='grimoire'
  const labels=pageLabels(selected)
  const ordered=contents(pages,thematic)
  const current=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    current.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[entry?.meta.id])
  let section=0
  return <aside className="book-toc" aria-label="Содержание">
    <BookBinding book={selected} series={series} cover/>
    <h4>Содержание <span>{ordered.length}</span></h4>
    <ol>{ordered.map(({page,depth},i)=>{
      const active=page.id===entry?.meta.id
      const heading=(active?title:page.title)||'Без названия'
      return <li key={page.id} data-child={depth>0} data-parent={ordered[i+1]?.depth>depth}
        style={{paddingInlineStart:Math.min(depth,5)*10}}>
        <button ref={active?current:null} aria-current={active?'page':undefined}
          title={heading} disabled={busy} onClick={()=>open(page.id)}>
          <span aria-hidden="true">{depth?'└':String(++section).padStart(2,'0')}</span>
          <span>{heading}</span>
        </button>
      </li>
    })}</ol>
    {entry&&<button className="toc-action" disabled={busy} onClick={create}>＋ {labels.create}</button>}
    {thematic&&entry&&<section className="related-entries">
      <h4>Связанные записи</h4>
      {entry.meta.links?.map(id=>{
        const target=pages.find(p=>p.id===id)
        return target&&<button key={id} disabled={busy} onClick={()=>open(id)}><Icon name="link"/><span>{target.title}</span></button>
      })}
      <button className="toc-action" disabled={pages.length<2||busy} onClick={links}>Настроить связи</button>
    </section>}
  </aside>
}

export function BookReader(props:Props){
  const {selected,series,draft,busy,showToc,focusMode,create,onPaperClick}=props
  const {entry,title,raw,source,epoch,sheet,edited,editTitle,editSource}=draft
  const labels=pageLabels(selected)
  const [folded,setFolded]=useState({reading:false,focus:true})
  const mode=focusMode?'focus':'reading'
  return <div className="reader-columns">
      {showToc&&<BookContents {...props}/>}
      <div className="manuscript" ref={sheet} onClick={onPaperClick}><div className="sheet" onClick={e=>{
        if(e.target instanceof HTMLElement&&e.target.matches('.sheet,fieldset,.book-page')){
          const body=sheet.current?.querySelector<HTMLElement>('.tiptap')
          if(body){body.focus();window.getSelection()?.collapse(body,body.childNodes.length)}
        }
      }}><fieldset disabled={busy} inert={busy}>
        {entry?<><div className="page-heading"><input className="page-title" aria-label={labels.title} value={title} onChange={e=>editTitle(e.target.value)}/><i aria-hidden="true"/></div>
        {raw?<textarea aria-label="Исходный Markdown" value={source} onChange={e=>editSource(e.target.value)}/>:
        <Grimoire key={epoch} draft={parse(entry.body)} save={edited} collapsed={folded[mode]}
          toggleToolbar={()=>setFolded(v=>({...v,[mode]:!v[mode]}))}/>}</>:<div className="empty-book">
          {!showToc&&<BookBinding book={selected} series={series} cover/>}
          <h3>{selected.title}</h3><p>{labels.empty}</p><button className="primary" onClick={create}>{labels.first}</button></div>}
      </fieldset></div></div></div>
}
