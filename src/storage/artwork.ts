import {artworkBytes,artworkEdge,validCrop} from '../domain/artwork'
import type {Artwork} from '../domain/collection'

// Read the frame dimensions before handing synced data to the image decoder.
export function validArtwork(art:Artwork){
  if(!validCrop(art)||typeof art.jpeg!=='string'||art.jpeg.length>4*Math.ceil(artworkBytes/3))return false
  let raw:string
  try{raw=atob(art.jpeg)}catch{return false}
  if(raw.length>artworkBytes||btoa(raw)!==art.jpeg||!raw.startsWith('\xff\xd8')||!raw.endsWith('\xff\xd9'))return false
  const word=(i:number)=>raw.charCodeAt(i)*256+raw.charCodeAt(i+1)
  for(let i=2;i+4<=raw.length;){
    if(raw.charCodeAt(i)!==255)return false
    const marker=raw.charCodeAt(i+1),size=word(i+2)
    if(size<2||i+2+size>raw.length-2)return false
    if(marker===0xc0||marker===0xc2){
      return size>=11&&[word(i+5),word(i+7)].every(n=>n>0&&n<=artworkEdge)
    }
    if(marker===0xda||marker===0xd9)return false
    i+=size+2
  }
  return false
}
