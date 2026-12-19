import {useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type Ref} from 'react'
import {createPortal} from 'react-dom'

export const spineAction='Щёлкните, чтобы открыть · потяните, чтобы переставить'
type SpineHint={anchor:HTMLButtonElement;title:string;description:string;details:string[]}
export type SpineHints={pointer:(hint:SpineHint|null)=>void;focus:(hint:SpineHint|null)=>void}

export function SpineCard({ref,hidden}:{ref:Ref<SpineHints>;hidden:boolean}){
  const [pointer,setPointer]=useState<SpineHint|null>(null)
  const [focus,setFocus]=useState<SpineHint|null>(null)
  const card=useRef<HTMLDivElement>(null)
  const hint=hidden?null:pointer??focus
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
      const top=above>=gutter?above:shelf.bottom+gutter
      node.style.left=Math.max(gutter,Math.min(left,document.documentElement.clientWidth-width-gutter))+'px'
      node.style.top=Math.max(gutter,Math.min(top,document.documentElement.clientHeight-height-gutter))+'px'
    }
    position()
    document.addEventListener('scroll',position,true)
    window.addEventListener('resize',position)
    return ()=>{document.removeEventListener('scroll',position,true);window.removeEventListener('resize',position)}
  },[hint])
  return hint&&createPortal(<div className="spine-card" ref={card} aria-hidden="true">
    <strong>{hint.title}</strong>
    {hint.description&&<div>{hint.description}</div>}
    <div>{hint.details.join(' · ')}</div>
    <div>{spineAction}</div>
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
