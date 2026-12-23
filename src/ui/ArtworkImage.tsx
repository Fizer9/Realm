import {useState,type ReactNode} from 'react'
import type {Artwork} from '../domain/collection'

export function ArtworkImage({image,fallback}:{image:Artwork;fallback?:ReactNode}){
  const [failed,setFailed]=useState<string>()
  if(failed===image.jpeg)return fallback??null
  const position=image.x+'% '+image.y+'%'
  return <span className="art-photo">
    <img alt="" draggable={false} src={'data:image/jpeg;base64,'+image.jpeg}
      onError={()=>setFailed(image.jpeg)}
      style={{objectPosition:position,transformOrigin:position,transform:'scale('+image.zoom/100+')'}}/>
  </span>
}
