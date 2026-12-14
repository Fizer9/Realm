import type {CSSProperties} from 'react'
import {forms,heights,width,type Appearance} from '../storage/collection'

export function Binding({a,title,words=0,cover=false,collection}:{a:Appearance;title:string;words?:number;cover?:boolean;collection?:Appearance}){
  const css={'--leather':a.binding,'--trim':a.trim,'--spine-width':width(a,words)+'px','--book-height':heights[a.height]+'px'} as CSSProperties
  return <span aria-hidden="true" style={css} className={['binding',a.form,a.style,a.element,cover?'cover':''].join(' ')}>
    <span className="binding-edge" style={collection?{backgroundColor:collection.binding,borderColor:collection.trim}:undefined}/><span className="sigil">{a.symbol}</span><span className="spine-title">{title||forms[a.form]}</span><span className="binding-foot" style={collection?{backgroundColor:collection.binding,borderColor:collection.trim}:undefined}/>
  </span>
}

export function Crest(){return <svg className="carving" viewBox="0 0 184 26" fill="none" aria-hidden="true">
  <g stroke="currentColor" strokeWidth=".9"><path d="M0 18h30c17 0 18-13 38-9l14 4m102 5h-30c-17 0-18-13-38-9l-14 4M18 21c26 0 32-8 50-6l15 2m83 4c-26 0-32-8-50-6l-15 2"/>
  <path d="m92 2 8 11-8 11-8-11z"/><path d="m92 7 3 6-3 6-3-6z" fill="currentColor"/></g></svg>}

