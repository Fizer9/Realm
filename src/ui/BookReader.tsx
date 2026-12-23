import {contents,type Meta} from '../domain/catalog'
import {type Appearance,type Item} from '../domain/collection'
import {parse} from '../formats/markdown'
import {BookBinding} from './Binding'
import {Grimoire} from './Grimoire'
import {pageLabels} from './collectionLabels'
import type {usePageDraft} from './usePageDraft'

type Props={
  selected:Item;series?:Appearance;pages:Meta[];draft:ReturnType<typeof usePageDraft>;busy:boolean;showToc:boolean
  open:(id:string)=>void;create:()=>void;links:()=>void;onPaperClick:()=>void
}

export function BookReader({selected,series,pages,draft,busy,showToc,open,create,links,onPaperClick}:Props){
  const {entry,title,raw,source,epoch,sheet,edited,editTitle,editSource}=draft
  const thematic=selected.place.appearance?.form==='grimoire'
  const labels=pageLabels(selected)
  const orderedPages=contents(pages,thematic)
  return <div className="reader-columns">
      {showToc&&<aside className="book-toc" aria-label="Содержание">
        <BookBinding book={selected} series={series} cover/><h4>Содержание</h4>
        {orderedPages.map(({page:p,depth})=><button key={p.id} style={{paddingInlineStart:8+Math.min(depth,5)*11}} aria-current={p.id===entry?.meta.id?'page':undefined} disabled={busy} onClick={()=>open(p.id)}>{p.title}</button>)}
        {entry&&<button onClick={create}>＋ {labels.create}</button>}
        {thematic&&entry&&<><h4>Связанные записи</h4>{entry.meta.links?.map(id=>{const target=pages.find(p=>p.id===id);return target&&<button key={id} onClick={()=>open(id)}>{target.title}</button>})}
        <button disabled={pages.length<2} onClick={links}>Настроить связи</button></>}</aside>}
      <div className="manuscript" ref={sheet} onClick={onPaperClick}><div className="sheet" onClick={e=>{
        if(e.target instanceof HTMLElement&&e.target.matches('.sheet,fieldset,.book-page')){
          const body=sheet.current?.querySelector<HTMLElement>('.tiptap')
          if(body){body.focus();window.getSelection()?.collapse(body,body.childNodes.length)}
        }
      }}><fieldset disabled={busy} inert={busy}>
        {entry?<><input className="page-title" aria-label={labels.title} value={title} onChange={e=>editTitle(e.target.value)}/>
        {raw?<textarea aria-label="Исходный Markdown" value={source} onChange={e=>editSource(e.target.value)}/>:
        <Grimoire key={epoch} draft={parse(entry.body)} save={edited}/>}</>:<div className="empty-book"><p>{labels.empty}</p><button className="primary" onClick={create}>{labels.first}</button></div>}
      </fieldset></div></div></div>
}
