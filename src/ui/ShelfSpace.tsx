import {useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type Ref} from 'react'
import {createPortal} from 'react-dom'
import {BookSummary,type bookSummary} from './BookSummary'
import {escapeLayers,useEscape} from '../navigation/useSpaces'

export const spineAction='Enter — открыть · Shift + F10 — действия'
type SpineHint={anchor:HTMLButtonElement;info:ReturnType<typeof bookSummary>}
export type SpineHints={pointer:(hint:SpineHint|null)=>void;focus:(hint:SpineHint|null)=>void}

export function SpineCard({ref,hidden}:{ref:Ref<SpineHints>;hidden:boolean}){
  const [pointer,setPointer]=useState<SpineHint|null>(null)
  const [focus,setFocus]=useState<SpineHint|null>(null)
  const card=useRef<HTMLDivElement>(null)
  const hint=hidden?null:pointer??focus
  useLayoutEffect(()=>{if(hidden){setPointer(null);setFocus(null)}},[hidden])
  useEscape('library',()=>{
    if(!hint)return
    setPointer(null);setFocus(null)
    return true
  },escapeLayers.view)
  useImperativeHandle(ref,()=>({pointer:setPointer,focus(next){if(next)setPointer(null);setFocus(next)}}),[])
  useLayoutEffect(()=>{
    const node=card.current
    const row=hint?.anchor.closest('.shelf-space')
    const gallery=row?.closest('.case-gallery')
    if(!node||!hint||!row||!gallery)return
    const position=()=>{
      const spine=hint.anchor.getBoundingClientRect(), shelf=row.getBoundingClientRect(), wall=gallery.getBoundingClientRect()
      const visible=hint.anchor.isConnected&&spine.right>shelf.left&&spine.left<shelf.right&&spine.bottom>wall.top&&spine.top<wall.bottom
      node.style.visibility=visible?'visible':'hidden'
      const {width,height}=node.getBoundingClientRect()
      const gutter=8
      const left=spine.left+(spine.width-width)/2
      const above=shelf.top-height-gutter
      const below=shelf.bottom+gutter
      const roomBelow=document.documentElement.clientHeight-shelf.bottom
      const preferAbove=above>=gutter||(roomBelow<height+2*gutter&&shelf.top>roomBelow)
      const top=preferAbove?above:below
      node.style.left=Math.max(gutter,Math.min(left,document.documentElement.clientWidth-width-gutter))+'px'
      node.style.top=Math.max(gutter,Math.min(top,document.documentElement.clientHeight-height-gutter))+'px'
    }
    position()
    document.addEventListener('scroll',position,true)
    window.addEventListener('resize',position)
    return ()=>{document.removeEventListener('scroll',position,true);window.removeEventListener('resize',position)}
  },[hint])
  return hint&&createPortal(<div className="spine-card" ref={card} aria-hidden="true">
    <BookSummary info={hint.info} showTitle/>
    <div className="spine-action">{pointer?'Щёлкните, чтобы открыть · потяните, чтобы переставить':spineAction}</div>
  </div>,document.body)
}

export function ShelfSpace({children,onAdd,label,empty,ornament}:{children:React.ReactNode;onAdd:()=>void;label:string;empty:boolean;ornament:number}){
  const ref=useRef<HTMLDivElement>(null),[overflow,setOverflow]=useState(false)
  useEffect(()=>{const el=ref.current!;const check=()=>setOverflow(el.scrollWidth>el.clientWidth+1)
    const ro=new ResizeObserver(check);ro.observe(el);for(const child of el.children)ro.observe(child);check();return ()=>ro.disconnect()},[children])
  const addLabel=`Добавить книгу на полку „${label}“`
  return <><div className="shelf-space" ref={ref} onKeyDown={e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    const spines=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > .shelf-slot > .shelf-book'))
    const current=spines.indexOf(e.target as HTMLButtonElement)
    if(current<0)return
    e.preventDefault()
    spines[current+(e.key==='ArrowLeft'?-1:1)]?.focus()
  }}>{children}<button className="place-new" data-empty={empty} onClick={onAdd} title={addLabel} aria-label={addLabel}>＋</button>
    <span className="keepsake" data-ornament={ornament} aria-hidden="true"/>
  </div>
  {overflow&&<small className="shelf-overflow" title="Прокрутите ряд, измените толщину или добавьте полку.">Полка заполнена <span aria-hidden="true">↔</span><span className="sr-only"> Прокрутите ряд, измените толщину или добавьте полку.</span></small>}</>
}
