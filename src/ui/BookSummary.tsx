import {bookLocation,type Catalog} from '../domain/catalog'
import {defaults,ordered,type Item} from '../domain/collection'
import {BookBinding} from './Binding'
import {forms,pageLabels} from './collectionLabels'

export function bookKind(book:Item){
  const form=book.place.appearance?.form??'book'
  return form==='volume'?forms[form]+' '+book.place.volumeNumber:forms[form]
}

export function bookSummary(data:Catalog,book:Item,stats:ReadonlyMap<string,{words:number;pages:number}>){
  const appearance=book.place.appearance??defaults
  const set=appearance.form==='volumes'
  const volumes=set?ordered(data.books,book.id):[]
  const {pages,words}=volumes.reduce((total,v)=>{
    const volume=stats.get(v.id)
    return {pages:total.pages+(volume?.pages??0),words:total.words+(volume?.words??0)}
  },stats.get(book.id)??{pages:0,words:0})
  const kind=bookKind(book)+(set?' · Томов: '+volumes.length:'')
  const counts=pageLabels(book).count+': '+pages+' · Слов: '+words
  const series=appearance.form==='volume'?bookLocation(data,book).group?.place.appearance:undefined
  const byline=[appearance.subtitle,appearance.author].filter(Boolean).join(' · ')
  return {book,series,volumes,words,kind,counts,byline,description:appearance.description}
}

export function BookSummary({info,showTitle=false}:{info:ReturnType<typeof bookSummary>;showTitle?:boolean}){
  const {book,series,description,kind,counts}=info
  return <div className="book-summary">
    <BookBinding book={book} series={series} cover/>
    <div>
      {showTitle&&<strong>{book.title}</strong>}
      {info.byline&&<span className="book-byline">{info.byline}</span>}
      <span className="book-kind">{kind}</span>
      {description&&<p>{description}</p>}
      <small>{counts}</small>
    </div>
  </div>
}
