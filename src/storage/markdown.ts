import type { JSONContent as Node } from '@tiptap/react'

type Mark = NonNullable<Node['marks']>[number]
const plain = (s: string) => s.replace(/[\\*_[\]~<>#\x60!|]/g, '\\$&')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
export const imagePath = /^\.\.\/\.\.\/attachments\/[a-f0-9-]{36}\.png$/
function color(value: unknown) {
  if (typeof value !== 'string' || !/^#[a-f\d]{6}$/i.test(value)) throw Error('Неизвестный формат цвета')
  return value
}
function href(value: unknown) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || /[\s<>"]/.test(value)) throw Error('Поддерживаются веб-ссылки HTTP и HTTPS')
  return value
}
function markText(text: string, mark: Mark, mixed: boolean) {
  switch (mark.type) {
    case 'bold': return mixed ? '<strong>'+text+'</strong>' : '**'+text+'**'
    case 'italic': return mixed ? '<em>'+text+'</em>' : '*'+text+'*'
    case 'strike': return mixed ? '<s>'+text+'</s>' : '~~'+text+'~~'
    case 'underline': return '<u>'+text+'</u>'
    case 'highlight': return '<mark data-color="'+color(mark.attrs?.color ?? '#f5c47e')+'">'+text+'</mark>'
    case 'ink': return '<span style="color:'+color(mark.attrs?.color)+'">'+text+'</span>'
    case 'link': {
      const url = href(mark.attrs?.href)
      if (mark.attrs?.title) throw Error('Ссылка содержит дополнительный заголовок')
      return mixed || /[()]/.test(url) ? '<a href="'+esc(url)+'">'+text+'</a>' : '['+text+']('+url+')'
    }
    default: throw Error('Неподдерживаемое форматирование: '+mark.type)
  }
}
function inline(node: Node): string {
  if (node.type === 'hardBreak') return '<br>'
  if (node.type === 'image' && imagePath.test(node.attrs?.src)) return '!['+plain(node.attrs?.alt ?? '')+']('+node.attrs!.src+')'
  if (node.type !== 'text') throw Error('Неизвестный элемент строки')
  const marks = [...(node.marks ?? [])].sort((a,b)=>a.type.localeCompare(b.type))
  return marks.reduce((s,m) => markText(s,m,marks.length > 1 || /^\s|\s$/.test(node.text ?? '')), plain(node.text ?? ''))
}
function block(node: Node): string {
  const children = node.content ?? []
  switch(node.type) {
    case 'paragraph': return children.map(inline).join('') || '<p></p>'
    case 'heading': return '#'.repeat(node.attrs?.level ?? 2)+' '+children.map(inline).join('')
    case 'blockquote': return children.map(block).join('\n\n').split('\n').map(s=>'> '+s).join('\n')
    case 'horizontalRule': return '---'
    case 'bulletList': case 'orderedList': {
      return children.map((item,i)=>{
        if (item.type !== 'listItem' || item.content?.length !== 1 || item.content[0].type !== 'paragraph') throw Error('Для вложенных списков используйте исходный Markdown')
        return (node.type==='bulletList' ? '- ' : (i+(node.attrs?.start ?? 1))+'. ')+block(item.content[0])
      }).join('\n')
    }
    default: throw Error('Неподдерживаемый блок: '+node.type)
  }
}
export function serialize(doc: Node) {
  if (doc.type !== 'doc') throw Error('Ожидался документ')
  return (doc.content ?? []).map(block).join('\n\n')
}
function inlineNodes(s: string, marks: Mark[] = []): Node[] {
  const nodes: Node[] = []
  const add = (text: string) => {
    const last = nodes.at(-1)
    if (last?.type === 'text' && JSON.stringify(last.marks ?? []) === JSON.stringify(marks)) last.text += text
    else nodes.push({type:'text',text,...(marks.length ? {marks:[...marks]} : {})})
  }
  // All HTML is interpreted as a small set of nodes. Never insert external markup into the DOM.
  for (let i=0;i<s.length;) {
    const tail=s.slice(i)
    if (tail.startsWith('\\') && tail.length>1) {add(tail[1]);i+=2;continue}
    if (tail.startsWith('<br>')) {nodes.push({type:'hardBreak'});i+=4;continue}
    const img=/^!\[((?:\\.|[^\]\\])*)\]\(([^)]+)\)/.exec(tail)
    if (img && imagePath.test(img[2])) {nodes.push({type:'image',attrs:{src:img[2],alt:img[1].replace(/\\(.)/g,'$1')}});i+=img[0].length;continue}
    const link=/^\[((?:\\.|[^\]\\])*)\]\((https?:\/\/[^)\s]+)\)/.exec(tail)
    if (link) {nodes.push(...inlineNodes(link[1],[...marks,{type:'link',attrs:{href:href(link[2])}}]));i+=link[0].length;continue}
    const tag=/^(?:<(strong|em|s|u)>|<mark data-color="(#[a-f\d]{6})">|<span style="color:(#[a-f\d]{6})">|<a href="([^"]+)">)/i.exec(tail)
    let open='',end='',mark: Mark | undefined
    if (tag) {
      const name=tag[1] || (tag[2] ? 'mark' : tag[3] ? 'span' : 'a')
      open=tag[0];end='</'+name+'>'
      const type: Record<string,string> = {strong:'bold',em:'italic',s:'strike',u:'underline',mark:'highlight',span:'ink',a:'link'}
      mark={type:type[name],...(tag[2]||tag[3] ? {attrs:{color:tag[2]||tag[3]}} : tag[4] ? {attrs:{href:href(unesc(tag[4]))}} : {})}
    } else {
      open=['**','~~','*'].find(t=>tail.startsWith(t)) ?? '';end=open
      if (open) mark={type:open==='**'?'bold':open==='~~'?'strike':'italic'}
    }
    if (mark) {
      let index=tail.indexOf(end,open.length)
      while(index>=0 && (tail.slice(0,index).match(/\\+$/)?.[0].length ?? 0)%2===1) index=tail.indexOf(end,index+1)
      if(index>open.length) {nodes.push(...inlineNodes(tail.slice(open.length,index),[...marks,mark]));i+=index+end.length;continue}
    }
    add(s[i++])
  }
  return nodes
}
function paragraph(line: string): Node {
  return {type:'paragraph',...(line && line!=='<p></p>' ? {content:inlineNodes(line)} : {})}
}
function blocks(lines: string[]): Node[] {
  const result: Node[]=[]
  for (let i=0;i<lines.length;) {
    const line=lines[i++];if(!line)continue
    const heading=/^(#{1,6}) (.*)$/.exec(line)
    if(heading){result.push({type:'heading',attrs:{level:heading[1].length},content:inlineNodes(heading[2])});continue}
    if(line==='---'){result.push({type:'horizontalRule'});continue}
    if(line.startsWith('> ')){const quoted=[line.slice(2)];while(lines[i]?.startsWith('> '))quoted.push(lines[i++].slice(2));result.push({type:'blockquote',content:blocks(quoted)});continue}
    const list=/^(-|(\d+)\.) (.*)$/.exec(line)
    if(list){
      const pattern=list[2] ? /^\d+\. (.*)$/ : /^- (.*)$/
      const items=[list[3]]
      while(i<lines.length && pattern.test(lines[i]))items.push(pattern.exec(lines[i++])![1])
      result.push({type:list[2]?'orderedList':'bulletList',...(list[2]?{attrs:{start:Number(list[2])}}:{}),content:items.map(s=>({type:'listItem',content:[paragraph(s)]}))});continue
    }
    result.push(paragraph(line))
  }
  return result.length ? result : [paragraph('')]
}
export function parse(body: string): Node {return {type:'doc',content:blocks(body.split('\n'))}}
export function editable(body:string) {
  if (!body) return true
  try {return serialize(parse(body))===body} catch {return false}
}

// Refuse to replace a draft unless the writer can reproduce the entire source document.
export function checkedMarkdown(doc:Node) {
  const text=serialize(doc)
  function meaning(n:Node): unknown {
    const attrs=n.attrs ?? {}
    const properties=n.type==='image'?[attrs.src,attrs.alt ?? '']:n.type==='heading'?[attrs.level]:n.type==='orderedList'?[attrs.start ?? 1]:[]
    return [n.type,n.text ?? '',properties,(n.marks ?? []).map(m=>[m.type,m.attrs?.color ?? m.attrs?.href ?? '']).sort(),(n.content ?? []).map(meaning)]
  }
  if(JSON.stringify(meaning(parse(text)))!==JSON.stringify(meaning(doc))) throw Error('Форматирование не прошло проверку. Черновик остаётся открытым.')
  return text
}

