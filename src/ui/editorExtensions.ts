import { Mark, Node } from '@tiptap/react'
import Highlight from '@tiptap/extension-highlight'
import {contrastingInk,paperInk} from './contrast'
import { imagePath } from '../formats/markdown'
import type {Library} from '../application/library'

export const Ink=Mark.create({
  name:'ink',
  addAttributes:()=>({color:{default:'#467499',parseHTML:el=>el.getAttribute('data-ink')}}),
  parseHTML:()=>[{tag:'span[data-ink]'}],
  renderHTML:({mark})=>{
    const color=mark.attrs.color
    if(!/^#[a-f\d]{6}$/i.test(color))return ['span',{},0]
    return ['span',{'data-ink':color,style:'--day-ink:'+paperInk(color,false)+';--night-ink:'+paperInk(color,true)},0]
  },
})
export const PageHighlight=Highlight.extend({
  renderHTML({HTMLAttributes,mark}){
    const color=mark.attrs.color
    if(!/^#[a-f\d]{6}$/i.test(color))return ['mark',HTMLAttributes,0]
    return ['mark',{'data-color':color,style:'background-color:'+color+';color:'+contrastingInk(color)},0]
  }
}).configure({multicolor:true})
export const Attachment=(image:Library["image"])=>Node.create({
  name:'image',inline:true,group:'inline',atom:true,
  addAttributes:()=>({src:{default:''},alt:{default:''}}),
  parseHTML:()=>[{tag:'img[data-attachment]'}],
  renderHTML:({node})=>['img',{'data-attachment':node.attrs.src,alt:node.attrs.alt}],
  addNodeView:()=>({node})=>{
    const img=document.createElement('img')
    img.alt=node.attrs.alt || 'Вложение'
    if (imagePath.test(node.attrs.src)) void image({src:node.attrs.src})
      .then(data=>{img.src='data:image/png;base64,'+data}).catch(()=>{img.alt='Вложение недоступно'})
    return {dom:img}
  },
})

