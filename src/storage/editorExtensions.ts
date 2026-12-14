import { Mark, Node } from '@tiptap/react'
import { imagePath } from './markdown'
import { library } from './client'

export const Ink=Mark.create({
  name:'ink',
  addAttributes:()=>({color:{default:'#467499'}}),
  parseHTML:()=>[{tag:'span[data-ink]'}],
  renderHTML:({mark})=>['span',{'data-ink':mark.attrs.color,style:'color:'+mark.attrs.color},0],
})
export const Attachment=Node.create({
  name:'image',inline:true,group:'inline',atom:true,
  addAttributes:()=>({src:{default:''},alt:{default:''}}),
  parseHTML:()=>[{tag:'img[data-attachment]'}],
  renderHTML:({node})=>['img',{'data-attachment':node.attrs.src,alt:node.attrs.alt}],
  addNodeView:()=>({node})=>{
    const img=document.createElement('img')
    img.alt=node.attrs.alt || 'Вложение'
    if (imagePath.test(node.attrs.src)) void library<string>('image',{src:node.attrs.src})
      .then(data=>{img.src='data:image/png;base64,'+data}).catch(()=>{img.alt='Вложение недоступно'})
    return {dom:img}
  },
})

