import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {Item} from '../domain/collection'

// The gallery wraps without row containers. Measure the shared foot line of
// each row in scroll coordinates, then place its wall and floor behind it.
function arrangeGallery(wall:HTMLElement,scenery:HTMLElement,cabinets:HTMLElement[]){
  const style=getComputedStyle(wall)
  const right=wall.clientWidth-parseFloat(style.paddingRight)
  const foreground=parseFloat(style.paddingBottom)
  const origin=wall.getBoundingClientRect().top-wall.scrollTop
  const lines=new Map<number,HTMLElement[]>()
  for(const cabinet of cabinets){
    const baseline=Math.round(cabinet.getBoundingClientRect().bottom-origin)
    const line=lines.get(baseline)??[]
    line.push(cabinet)
    lines.set(baseline,line)
  }
  // Complete all geometry reads before writing styles during live resize.
  const rows=Array.from(lines,([baseline,line])=>{
    const first=line[0],last=line[line.length-1]
    return {baseline,line,free:right-last.offsetLeft-last.offsetWidth,
      firstTop:first.offsetTop,firstCenter:first.offsetLeft+first.offsetWidth/2}
  })
  const contentHeight=Math.round((rows.at(-1)?.baseline??0)+foreground)
  const bottom=Math.max(wall.clientHeight,contentHeight)
  let top=0
  for(const [index,element] of Array.from(scenery.children).entries()){
    const bay=element as HTMLElement
    const row=rows[index]
    bay.hidden=!row
    if(!row)continue
    const {baseline,line,free,firstTop,firstCenter}=row
    for(const cabinet of line)cabinet.style.setProperty('--cabinet-shift',free>240?`${free/2}px`:'0px')
    const end=index===rows.length-1?bottom:baseline+foreground
    bay.style.top=top+'px'
    bay.style.height=end-top+'px'
    bay.style.setProperty('--floor',end-baseline+18+'px')
    // Use side lamps for a wide margin or one sconce above a shorter cabinet.
    const clearance=firstTop-top
    bay.toggleAttribute('data-lamps',free>300)
    bay.toggleAttribute('data-sconce',free<=240&&clearance>=180)
    bay.style.setProperty('--lamp-x',firstCenter+'px')
    bay.style.setProperty('--lamp-y',clearance/2+'px')
    top=end
  }
  return contentHeight
}

export function useGallery(cases:Item[],collection?:Item){
  const gallery=useRef<HTMLDivElement>(null)
  const backdrop=useRef<HTMLDivElement>(null)
  const [resizing,setResizing]=useState(false)
  const ribbon=useRef<HTMLElement>(null)
  const [showRibbon,setShowRibbon]=useState(false),[currentCase,setCurrentCase]=useState('')
  useLayoutEffect(()=>{
    const wall=gallery.current,scenery=backdrop.current
    if(!wall||!scenery)return
    const cabinets=Array.from(wall.querySelectorAll<HTMLElement>(':scope > .bookcase'))
    let width=wall.clientWidth, timer:number|undefined
    const layout=()=>{
      if(!wall.clientWidth)return
      if(width!==wall.clientWidth){
        width=wall.clientWidth;setResizing(true);clearTimeout(timer)
        timer=window.setTimeout(()=>setResizing(false),200)
      }
      const contentHeight=arrangeGallery(wall,scenery,cabinets)
      setShowRibbon(!!cabinets.length&&contentHeight>wall.clientHeight+(ribbon.current?.offsetHeight??0)+1)
    }
    layout()
    // Refresh row offsets before the first animation frame can use the old
    // translations on the newly wrapped flex rows.
    window.addEventListener('resize',layout)
    const observer=new ResizeObserver(layout)
    observer.observe(wall)
    for(const cabinet of cabinets)observer.observe(cabinet)
    return ()=>{
      window.removeEventListener('resize',layout)
      observer.disconnect();clearTimeout(timer);setResizing(false)
    }
  },[cases,collection])
  useEffect(()=>{
    const wall=gallery.current
    if(!wall||!showRibbon)return
    const visible=new Map<Element,number>()
    const observer=new IntersectionObserver(entries=>{
      for(const item of entries)visible.set(item.target,item.intersectionRatio)
      const first=[...visible].sort((a,b)=>b[1]-a[1])[0]
      if(first?.[1])setCurrentCase((first[0] as HTMLElement).dataset.case??'')
    },{root:wall,threshold:[0,.1,.25,.5,.75,.95,1]})
    for(const cabinet of wall.querySelectorAll(':scope > .bookcase'))observer.observe(cabinet)
    return ()=>observer.disconnect()
  },[showRibbon,cases,collection])
  return {gallery,backdrop,resizing,ribbon,showRibbon,currentCase}
}
