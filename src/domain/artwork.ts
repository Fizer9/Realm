import type {Appearance,Artwork} from './collection'

export const artworkEdge=512
export const artworkBytes=64*1024
export const initialCrop={zoom:100,x:50,y:50}
export const maxZoom=300

export function validCrop(art:Artwork){
  return typeof art==='object'&&Object.keys(art).length===4&&
    Number.isInteger(art.zoom)&&art.zoom>=100&&art.zoom<=maxZoom&&
    [art.x,art.y].every(n=>Number.isInteger(n)&&n>=0&&n<=100)
}

export function sameArtwork(a?:Artwork,b?:Artwork){
  return a===b||(!a&&!b)||!!(a&&b&&a.jpeg===b.jpeg&&a.zoom===b.zoom&&a.x===b.x&&a.y===b.y)
}

export function setArtwork(book:Appearance,image?:Artwork):Appearance{
  const {artwork,...rest}=book
  return image?{...rest,layout:'illustrated',artwork:image}:rest
}

// Offsets are a percentage of the excess image on each axis at the current zoom.
export function panArtwork(start:Artwork,ratio:number,width:number,height:number,dx:number,dy:number):Artwork{
  const scale=start.zoom/100
  const move=(position:number,delta:number,excess:number)=>excess<1?position:
    Math.max(0,Math.min(100,Math.round(position-100*delta/excess)))
  return {...start,x:move(start.x,dx,Math.max(width,height*ratio)*scale-width),
    y:move(start.y,dy,Math.max(height,width/ratio)*scale-height)}
}
