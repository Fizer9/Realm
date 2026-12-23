import {useRef,useState} from 'react'
import type {Appearance,Artwork} from '../domain/collection'
import {initialCrop,maxZoom,panArtwork,setArtwork} from '../domain/artwork'
import {readCoverImage} from '../system/coverImage'
import {importArtwork} from '../application/coverArtwork'
import {ArtworkImage} from './ArtworkImage'

type Props={
  book:Appearance
  change:(a:Appearance)=>void
  importing:(busy:boolean)=>void
}

export function ArtworkEditor({book,change,importing}:Props){
  const file=useRef<HTMLInputElement>(null)
  const drag=useRef<{id:number;left:number;top:number;ratio:number;start:Artwork}|null>(null)
  const [error,setError]=useState('')
  const image=book.artwork
  const active=book.layout==='illustrated'
  function apply(next?:Artwork){
    setError('')
    change(setArtwork(book,next))
  }
  async function load(source:File){
    setError('')
    importing(true)
    try{apply(await importArtwork((edge,bytes)=>readCoverImage(source,edge,bytes)))}
    catch(e){
      setError(e instanceof Error&&!(e instanceof DOMException)?e.message:'Не удалось открыть файл. Попробуйте другое изображение.')
    }finally{importing(false)}
  }
  function slider(key:'zoom'|'x'|'y',label:string){
    if(!image)return
    return <label className={'art-slider-'+key}>{label} · {image[key]}%
      <input type="range" aria-label={label} min={key==='zoom'?100:0} max={key==='zoom'?maxZoom:100}
        value={image[key]} onChange={event=>apply({...image,[key]:event.target.valueAsNumber})}/>
    </label>
  }
  return <section className="art-editor" aria-label="Иллюстрация книги">
    <input hidden type="file" ref={file} aria-label="Файл иллюстрации" accept="image/png,image/jpeg,image/webp"
      onChange={event=>{
        const source=event.currentTarget.files?.[0]
        event.currentTarget.value=''
        if(source)void load(source)
      }}/>
    <div className="art-actions">
      <button type="button" aria-label={image?'Заменить рисунок':'Добавить рисунок'} onClick={()=>file.current?.click()}>
        {image?<>Заменить<span> рисунок</span></>:'Добавить рисунок'}
      </button>
      {image&&!active&&<button type="button" onClick={()=>apply(image)}>Показать на обложке</button>}
      {image&&active&&<button type="button" onClick={()=>apply({...image,...initialCrop})}>Сбросить кадр</button>}
      {image&&<button type="button" aria-label="Убрать рисунок" onClick={()=>apply()}>Убрать<span> рисунок</span></button>}
    </div>
    {error&&<small role="alert">{error}</small>}
    {!image&&<small>PNG, JPEG или WebP до 12 МиБ. Загрузка включит макет «Иллюстрация».</small>}
    {image&&!active&&<small>Рисунок сохранится в книге. Он виден только в макете «Иллюстрация».</small>}
    {image&&active&&<>
      <div className="art-adjust">
        <div className="art-crop"
          onPointerDown={event=>{
            const frame=event.currentTarget,photo=frame.querySelector('img')
            if(!event.isPrimary||event.button!==0||!photo?.naturalHeight)return
            frame.setPointerCapture(event.pointerId)
            drag.current={id:event.pointerId,left:event.clientX,top:event.clientY,
              ratio:photo.naturalWidth/photo.naturalHeight,start:image}
          }}
          onPointerMove={event=>{
            const point=drag.current
            if(!point||point.id!==event.pointerId)return
            const {width,height}=event.currentTarget.getBoundingClientRect()
            apply(panArtwork(point.start,point.ratio,width,height,event.clientX-point.left,event.clientY-point.top))
          }}
          onLostPointerCapture={()=>{drag.current=null}}>
          <ArtworkImage image={image} fallback={<span role="alert">Рисунок недоступен. На обложке видна гравюра.</span>}/>
        </div>
        <div className="art-sliders">
          {slider('zoom','Масштаб')}
          {slider('x','По горизонтали')}
          {slider('y','По вертикали')}
        </div>
      </div>
      <small>Перетащите рисунок или настройте кадр ползунками. В книге сохранится вся уменьшенная копия, включая края за рамкой.</small>
    </>}
  </section>
}
