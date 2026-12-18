import {useState} from 'react'
import {pagesOf,restoreOptions,type Catalog,type Meta} from '../domain/catalog'
import {type Item} from '../domain/collection'
import {locationOf,shelfLabel,pageLabels} from './collectionLabels'
import {LibraryDialog} from './LibraryDialog'

type Props={data:Catalog;busy:boolean;close:()=>void;error:string}
export function DeleteBook({data,item,busy,close,confirm,error}:Props&{item:Item;confirm:()=>void}){
  return <LibraryDialog title="Удалить книгу?" onClose={close}>
    <h4>«{item.title}»</h4>
    <p>{locationOf(data,item)} · {pageLabels(item).count}: {pagesOf(data,item.id).length}</p>
    <p>Книга перейдёт в корзину со всем содержимым. Её можно будет восстановить.</p>
    {error&&<p role="alert">{error}</p>}
    <div className="trash-actions">
      <button data-initial-focus disabled={busy} onClick={close}>Отмена</button>
      <button className="danger-action" disabled={busy} onClick={confirm}>Переместить книгу в корзину</button>
    </div>
  </LibraryDialog>
}
export function Trash({data,busy,close,error,book,page}:Props&{book:(item:Item,parent:string)=>void;page:(p:Meta)=>void}){
  const [dest,setDest]=useState<Record<string,string>>({})
  return <LibraryDialog title="Корзина" onClose={close}>
    {error&&<p role="alert">{error}</p>}
    {!data.discarded?.length&&!data.trash.length&&<p>Корзина пуста.</p>}
    {!!data.discarded?.length&&<h4>Книги</h4>}
    {data.discarded?.map(item=>{
      const {volume,shelves,parent:original}=restoreOptions(data,item)
      const parent=original??dest[item.id]
      return <section className="trash-row" key={item.id}>
        <small>{locationOf(data,item)}</small>
        {data.changedInTrash?.includes(item.id)&&<p role="status">Страницы изменились после удаления. При восстановлении появятся последние изменения.</p>}
        {!original&&(volume?<p>Исходное собрание недоступно.</p>:shelves.length?
          <label>Куда восстановить<select value={parent??''} onChange={e=>setDest({...dest,[item.id]:e.target.value})}>
            <option value="">Выберите полку</option>
            {shelves.map(s=><option key={s.id} value={s.id}>{data.cases.find(c=>c.id===s.place.parent)?.title} / {shelfLabel(s,shelves)}</option>)}
          </select></label>:<p>Сначала создайте полку в библиотеке.</p>)}
        <button disabled={busy||!parent} onClick={()=>book(item,parent)}>Восстановить книгу «{item.title}»</button>
      </section>
    })}
    {!!data.trash.length&&<h4>Страницы</h4>}
    {data.trash.map(p=><section className="trash-row" key={p.id}>
      <small>{data.books.find(b=>b.id===p.grimoireId)?.title}</small>
      <button disabled={busy} onClick={()=>page(p)}>Восстановить «{p.title}»</button>
    </section>)}
  </LibraryDialog>
}
