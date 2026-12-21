import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import type {Space} from '../navigation/rooms'
import {Icon, paths} from '../ui/Icon'
import {landscape} from './landscape'
import hall from './hall.webp'
import tower from './tower.webp'

function mountScene(host:HTMLDivElement, initiallyPaused:boolean) {
  const context=()=>document.createElement('canvas').getContext('2d')
  const sky=context(), heavens=context(), land=context(), lights=context()
  if(!sky || !heavens || !land || !lights) return null
  const layers={sky,heavens,land,lights}
  host.append(sky.canvas,heavens.canvas,land.canvas,lights.canvas)
  let draw:ReturnType<typeof landscape>|undefined
  let elapsed=initiallyPaused?2:0, last:number|undefined, frame=0
  let paused=initiallyPaused, emblem:Path2D|null=null, progress=0
  let preview:Space='hall'

  function tick(now:number){
    frame=requestAnimationFrame(tick)
    if(last===undefined) last=now
    const delta=now-last
    // Limit ambient painting on high-refresh displays.
    if(delta<1000/30-1) return
    last=now
    const seconds=Math.min(delta/1000,.08)
    elapsed+=seconds
    progress=Math.max(0,Math.min(1,progress+seconds*(preview==='hall'?-4:2)))
    if(!progress) emblem=null
    draw?.(elapsed,emblem,progress)
  }
  function sync(){
    cancelAnimationFrame(frame)
    last=undefined
    if(!paused && !document.hidden && draw) frame=requestAnimationFrame(tick)
  }
  const resize=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect
    draw=width && height ? landscape(layers,width,height) : undefined
    draw?.(elapsed,emblem,progress)
    sync()
  })
  resize.observe(host)
  document.addEventListener('visibilitychange',sync)
  return {
    pause(value:boolean){
      paused=value
      sync()
    },
    replay(){
      elapsed=progress=0
      preview='hall'
      emblem=null
      sync()
    },
    preview(space:Space){
      if((paused && space!=='hall') || space===preview) return
      preview=space
      if(space!=='hall'){
        emblem=new Path2D(paths[space])
        progress=0
      }
    },
    dispose(){
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange',sync)
      resize.disconnect()
      host.replaceChildren()
    }
  }
}

export function useHallMotion(active:boolean){
  const app=useRef<HTMLElement>(null)
  const world=useRef<HTMLDivElement>(null)
  const scene=useRef<ReturnType<typeof mountScene>>(null)
  const [available,setAvailable]=useState(true)
  const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const entrance=useRef<Animation[]>([])

  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setPaused(media.matches)
    media.addEventListener('change',change)
    return ()=>media.removeEventListener('change',change)
  },[])
  useLayoutEffect(()=>{
    if(!active || !world.current || !available) return
    scene.current=mountScene(world.current,paused)
    if(!scene.current) setAvailable(false)
    return ()=>{
      scene.current?.dispose()
      scene.current=null
    }
  },[active,available])
  useLayoutEffect(()=>{
    scene.current?.pause(paused)
    if(paused) for(const animation of entrance.current) animation.finish()
  },[paused])
  function clearEntrance(){
    for(const animation of entrance.current) animation.cancel()
    entrance.current=[]
  }
  function enter(animateDock:boolean){
    clearEntrance()
    const reveal=(selector:string,delay:number,transform:string)=>{
      const target=app.current?.querySelector(selector)
      if(target) entrance.current.push(target.animate(
        [{opacity:0,transform},{opacity:1,transform:'none'}],
        {duration:880,delay,easing:'cubic-bezier(.18,.76,.22,1)',fill:'backwards'}
      ))
    }
    reveal('.crest',0,'rotate(-80deg) scale(.5)')
    reveal('.scene-title>span',160,'translateX(-16px)')
    reveal('.scene-title h1 span',240,'translateY(22px)')
    reveal('.scene-title em',350,'translateY(28px)')
    if(animateDock) reveal('.dock',440,'translateY(25px)')
  }
  // The dock stays mounted between workspaces, including when focus returns to it.
  const firstVisit=useRef(active)
  useLayoutEffect(()=>{
    if(!active) firstVisit.current=false
    else if(!paused) enter(firstVisit.current)
    return clearEntrance
  },[active])

  return {
    app,world,available,paused,
    preview:(space:Space)=>scene.current?.preview(space),
    toggle:()=>setPaused(value=>!value),
    replay:()=>{
      scene.current?.replay()
      setPaused(false)
      enter(true)
      // RecentReading may mount after its catalog loads. Its entrance starts in CSS.
      for(const animation of app.current?.querySelector('.resume-reading')?.getAnimations()??[]){
        if(animation instanceof CSSAnimation && animation.animationName==='reading-in') animation.currentTime=0
      }
    }
  }
}

type Motion=ReturnType<typeof useHallMotion>

export function HallControls({motion}:{motion:Motion}){
  const label=motion.paused?'Запустить анимацию':'Приостановить анимацию'
  return <div className="hall-controls">
    <button onClick={motion.replay} title="Повторить анимацию" aria-label="Повторить анимацию"><Icon name="replay"/></button>
    <button onClick={motion.toggle} title={label} aria-label={label}><Icon name={motion.paused?'play':'pause'}/></button>
  </div>
}

export function HallArt({motion}:{motion:Motion}){
  if(motion.available) return <div className="world" aria-hidden="true" ref={motion.world}/>
  return <picture className="world" aria-hidden="true">
    <source media="(max-aspect-ratio: 4/5)" srcSet={tower}/>
    <img src={hall} alt="" draggable={false}/>
  </picture>
}
