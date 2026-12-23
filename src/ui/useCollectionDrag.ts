import {useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject} from 'react'
import type {Item, Kind} from '../domain/collection'

export type Subject = {kind:Kind; item:Item}
import type {Destination as Target} from '../application/library'
export type {Target}
type Point = {x:number; y:number}
const holdDelay=350
const swipeThreshold=9

// Some mobile browsers send a contextmenu while the finger is down,
// others synthesize a click on release, even on the ⋯ buttons.
function useCollectionPress(suppressClick:RefObject<boolean>){
  const touchStart=useRef<number|null>(null)
  return {
    onPointerDownCapture(e:PointerEvent){
      if(!e.isPrimary)return
      touchStart.current=e.pointerType==='touch'?e.timeStamp:null
      suppressClick.current=false
    },
    onPointerUpCapture(e:PointerEvent){
      if(touchStart.current!==null&&e.timeStamp-touchStart.current>=holdDelay)suppressClick.current=true
    },
    onClickCapture(e:MouseEvent){
      if(!suppressClick.current||!e.detail)return
      e.preventDefault()
      e.stopPropagation()
    },
    onContextMenuCapture(e:MouseEvent){
      const pointer='pointerType' in e.nativeEvent&&e.nativeEvent.pointerType
      if(pointer==='touch'||(!pointer&&touchStart.current!==null)){
        e.preventDefault()
        e.stopPropagation()
      }
    },
  }
}

type Gesture = {
  subject:Subject & {spineWidth:number}
  start:Point
  point?:Point
  pointer:number
  touchBook:boolean
  active:boolean
  hold?:number
  scroll?:number
}

export function zone(kind:Kind, parent:string|null, before='', next=''){
  return {'data-zone':kind,'data-parent':parent??'','data-before':before,'data-next':next}
}

function destination(kind:Kind, {x,y}:Point):Target|null{
  const hit=document.elementFromPoint(x,y)
  const zone=hit?.closest<HTMLElement>('[data-zone="'+kind+'"]')
  if(!zone)return kind==='case'&&hit?.closest('.case-gallery')?{parent:null,before:''}:null
  const parent=zone.dataset.parent||null
  const id=zone.dataset.before
  if(!id)return {parent,before:''}
  const rect=zone.getBoundingClientRect()
  const second=kind==='shelf'?y>rect.top+rect.height/2:x>rect.left+rect.width/2
  return {parent,before:second?(zone.dataset.next??''):id}
}

function scrollAtEdge({x,y}:Point){
  const hit=document.elementFromPoint(x,y)
  const row=hit?.closest('.shelf-space'), gallery=hit?.closest('.case-gallery')
  const left=row?.scrollLeft, top=gallery?.scrollTop
  if(row){
    const r=row.getBoundingClientRect()
    if(x>r.right-24)row.scrollLeft+=16
    else if(x<r.left+24)row.scrollLeft-=16
  }
  if(gallery){
    const r=gallery.getBoundingClientRect()
    if(y>r.bottom-30)gallery.scrollTop+=22
    else if(y<r.top+30)gallery.scrollTop-=22
  }
  return left!==row?.scrollLeft||top!==gallery?.scrollTop
}

export function useCollectionDrag(gallery:RefObject<HTMLElement|null>, enabled:boolean, lock:RefObject<boolean>, move:(subject:Subject,target:Target)=>void){
  const gesture=useRef<Gesture|null>(null)
  const suppressClick=useRef(false)
  const press=useCollectionPress(suppressClick)
  const [drag,setDrag]=useState<(Gesture['subject'] & {touchBook:boolean})|null>(null)
  const [point,setPoint]=useState<Point>({x:0,y:0})
  const [target,setTarget]=useState<Target|null>()

  function finish(){
    const g=gesture.current
    if(!g)return
    clearTimeout(g.hold)
    clearTimeout(g.scroll)
    gesture.current=null
    setDrag(null)
    setTarget(undefined)
  }

  useEffect(()=>{
    const wall=gallery.current
    if(!enabled||!wall)return
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||!gesture.current)return
      e.preventDefault()
      e.stopImmediatePropagation()
      suppressClick.current=true
      finish()
    }
    // Keep native scrolling until pickup. Changing touch-action mid-gesture
    // is too late, and React's passive touchmove cannot prevent scrolling.
    const touchMove=(e:TouchEvent)=>{
      const g=gesture.current
      if(g?.touchBook&&g.active&&e.cancelable)e.preventDefault()
    }
    const touchStart=(e:TouchEvent)=>{
      if(e.touches.length>1)finish()
    }
    // Releasing a held book must not generate a tap that opens it.
    const touchEnd=(e:TouchEvent)=>{
      if(suppressClick.current&&e.cancelable&&e.target instanceof Element&&e.target.closest('.shelf-book'))e.preventDefault()
    }
    wall.addEventListener('touchmove',touchMove,{passive:false})
    wall.addEventListener('touchend',touchEnd,{passive:false})
    window.addEventListener('touchstart',touchStart,{passive:true})
    window.addEventListener('keydown',escape,true)
    window.addEventListener('blur',finish)
    return ()=>{
      wall.removeEventListener('touchmove',touchMove)
      wall.removeEventListener('touchend',touchEnd)
      window.removeEventListener('touchstart',touchStart)
      window.removeEventListener('keydown',escape,true)
      window.removeEventListener('blur',finish)
      finish()
    }
  },[gallery,enabled])

  function pickup(g:Gesture){
    g.active=true
    suppressClick.current=true
    setDrag({...g.subject,touchBook:g.touchBook})
    setPoint(g.start)
  }
  // A stationary finger near the edge should keep moving the shelf.
  function autoScroll(g:Gesture){
    g.scroll=undefined
    if(!g.point||!scrollAtEdge(g.point))return
    setTarget(destination(g.subject.kind,g.point))
    g.scroll=window.setTimeout(()=>autoScroll(g),32)
  }
  function cancel(e:PointerEvent<HTMLElement>){
    if(gesture.current?.pointer===e.pointerId)finish()
  }
  function dragHandle(subject:Subject){
    return {
      onPointerDown:(e:PointerEvent<HTMLElement>)=>{
        if(!enabled||e.button!==0||!e.isPrimary||lock.current||gesture.current)return
        const start={x:e.clientX,y:e.clientY}
        const g:Gesture={
          subject:{...subject,spineWidth:e.currentTarget.getBoundingClientRect().width},
          start,pointer:e.pointerId,active:false,
          touchBook:e.pointerType==='touch'&&subject.kind==='book'
        }
        gesture.current=g
        e.currentTarget.setPointerCapture(e.pointerId)
        if(g.touchBook)g.hold=window.setTimeout(()=>pickup(g),holdDelay)
      },
      onPointerMove:(e:PointerEvent<HTMLElement>)=>{
        const g=gesture.current
        if(!g||g.pointer!==e.pointerId)return
        const distance=Math.hypot(e.clientX-g.start.x,e.clientY-g.start.y)
        if(!g.active){
          if(g.touchBook){
            if(distance>swipeThreshold){
              suppressClick.current=true
              finish()
            }
            return
          }
          if(distance<7)return
          pickup(g)
        }
        // Ignore finger jitter until a held book actually moves.
        if(g.touchBook&&!g.point&&distance<=swipeThreshold)return
        g.point={x:e.clientX,y:e.clientY}
        if(g.touchBook){
          g.scroll??=window.setTimeout(()=>autoScroll(g),32)
        }else scrollAtEdge(g.point)
        setPoint(g.point)
        setTarget(destination(g.subject.kind,g.point))
      },
      onPointerUp:(e:PointerEvent<HTMLElement>)=>{
        const g=gesture.current
        if(!g||g.pointer!==e.pointerId)return
        const t=g.point&&destination(g.subject.kind,{x:e.clientX,y:e.clientY})
        finish()
        if(t)move(g.subject,t)
      },
      onLostPointerCapture:cancel,
      onPointerCancel:cancel,
    }
  }
  return {drag,target,point,dragHandle,press}
}
