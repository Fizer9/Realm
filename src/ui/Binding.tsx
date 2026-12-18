import type {CSSProperties} from 'react'
import {width,type Appearance} from '../domain/collection'
import {forms,heights} from './collectionLabels'

function luminance(hex:string){
  const [red,green,blue]=[1,3,5].map(offset=>{
    const srgb=parseInt(hex.slice(offset,offset+2),16)/255
    return srgb<=0.04045?srgb/12.92:((srgb+0.055)/1.055)**2.4
  })
  return 0.2126*red+0.7152*green+0.0722*blue
}

const darkTitle='#2a2118', lightTitle='#fff3db'
const darkTitleLuminance=luminance(darkTitle), lightTitleLuminance=luminance(lightTitle)
function titleColor(binding:string){
  const leather=luminance(binding)+0.05
  const dark=leather/(darkTitleLuminance+0.05), light=(lightTitleLuminance+0.05)/leather
  if(Math.max(dark,light)>=4.5)return dark>light?darkTitle:lightTitle
  // The two palette colors leave a gap on midtones. Black and white cover that range.
  return leather/0.05>=4.5?'#000000':'#ffffff'
}

export function Binding({a,title,words=0,cover=false,collection}:{a:Appearance;title:string;words?:number;cover?:boolean;collection?:Appearance}){
  const ink=titleColor(a.binding)
  const css={'--leather':a.binding,'--trim':a.trim,'--title':ink,
    '--emboss':luminance(ink)>.5?'#160b05aa':'#fff2c973',
    '--spine-width':width(a,words)+'px','--book-height':heights[a.height]+'px'} as CSSProperties
  return <span aria-hidden="true" style={css} className={['binding',a.form,a.style,a.element,cover?'cover':''].join(' ')}>
    <span className="binding-edge" style={collection?{backgroundColor:collection.binding,borderColor:collection.trim}:undefined}/><span className="sigil">{a.symbol}</span><span className="spine-title">{title||forms[a.form]}</span><span className="binding-foot" style={collection?{backgroundColor:collection.binding,borderColor:collection.trim}:undefined}/>
  </span>
}

export function Crest(){return <svg className="carving" viewBox="0 0 184 26" fill="none" aria-hidden="true">
  <g stroke="currentColor" strokeWidth=".9"><path d="M0 18h30c17 0 18-13 38-9l14 4m102 5h-30c-17 0-18-13-38-9l-14 4M18 21c26 0 32-8 50-6l15 2m83 4c-26 0-32-8-50-6l-15 2"/>
  <path d="m92 2 8 11-8 11-8-11z"/><path d="m92 7 3 6-3 6-3-6z" fill="currentColor"/></g></svg>}

