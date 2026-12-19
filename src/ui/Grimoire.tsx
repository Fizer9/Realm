import { useMemo, useState } from 'react'
import { BubbleMenu } from '@tiptap/react/menus'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import type { JSONContent } from '@tiptap/react'
import { Attachment, Ink } from './editorExtensions'
import {useLibrary,problem,importPng} from './library'
import { escapeLayers, useEscape } from '../navigation/useSpaces'

// Tiptap dispatches a transaction when the options identity changes.
const selectionOptions={placement:'bottom',offset:8} as const

function useExtensions(){
  const {image}=useLibrary()
  return useMemo(()=>[StarterKit.configure({code:false,codeBlock:false,link:{openOnClick:false,autolink:false}}),
  Highlight.configure({multicolor:true}),Ink,Attachment(image)],[image])
}

export function GrimoirePreview({content}:{content:JSONContent}){
  const editor=useEditor({extensions:useExtensions(),content,editable:false,editorProps:{attributes:{lang:'ru'}}})
  return <EditorContent editor={editor}/>
}

export function Grimoire({ draft, save }: { draft: JSONContent; save: (value: JSONContent) => void }) {
  const library=useLibrary()
  const [expanded,setExpanded]=useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const editor = useEditor({
    extensions:useExtensions(),
    content: draft,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { 'aria-label': 'Текст редактора', role: 'textbox', 'aria-multiline': 'true', lang: 'ru' } },
    onUpdate: ({ editor }) => save(editor.getJSON()),
  })
  useEscape('library',()=>{
    if(url===null)return
    setError('');setUrl(null);editor?.commands.focus()
    return true
  },escapeLayers.form)
  if (!editor) return null
  const chain = () => editor.chain().focus()
  const commands: [name:string, glyph:string, pressed:boolean|undefined, run:()=>unknown, disabled?:boolean, shortcut?:string][] = [
    ['Заголовок', 'H₂', editor.isActive('heading'), () => chain().toggleHeading({ level: 2 }).run()],
    ['Жирный', 'B', editor.isActive('bold'), () => chain().toggleBold().run(), undefined, 'Ctrl+B'],
    ['Курсив', 'I', editor.isActive('italic'), () => chain().toggleItalic().run(), undefined, 'Ctrl+I'],
    ['Подчёркивание', 'U', editor.isActive('underline'), () => chain().toggleUnderline().run(), undefined, 'Ctrl+U'],
    ['Зачёркивание', 'S', editor.isActive('strike'), () => chain().toggleStrike().run(), undefined, 'Ctrl+Shift+S'],
    ['Цитата', '❝', editor.isActive('blockquote'), () => chain().toggleBlockquote().run()],
    ['Цветовое выделение', '▰', editor.isActive('highlight'), () => chain().toggleHighlight({ color: '#f5c47e' }).run()],
    ['Маркированный список', '• ≡', editor.isActive('bulletList'), () => chain().toggleBulletList().run()],
    ['Нумерованный список', '1 ≡', editor.isActive('orderedList'), () => chain().toggleOrderedList().run()],
    ['Ссылка', '↗', editor.isActive('link'), () => { setError(''); setExpanded(false);setUrl(editor.getAttributes('link').href ?? '') }],
    ['Отменить', '↶', undefined, () => chain().undo().run(), !editor.can().undo()],
    ['Повторить', '↷', undefined, () => chain().redo().run(), !editor.can().redo()],
  ]
  return <div className="book-page">
    <BubbleMenu editor={editor} options={selectionOptions} className="selection-menu" role="group" aria-label="Выделенный текст">
      {commands.filter(([name])=>['Жирный','Курсив','Подчёркивание','Цветовое выделение','Ссылка'].includes(name))
        .map(([name,glyph,pressed,run])=><button key={name} type="button" title={name}
          aria-label={'Выделение · '+name} aria-pressed={pressed} onMouseDown={e=>e.preventDefault()} onClick={run}>{glyph}</button>)}
    </BubbleMenu>
    <div className="toolbar" data-expanded={expanded} role="group" aria-label="Форматирование">{commands.map(([name, glyph, pressed, run, disabled, shortcut]) =>
      <button key={name} data-main={['Жирный','Курсив','Заголовок','Маркированный список','Отменить'].includes(name)} title={shortcut?`${name} (${shortcut})`:name} aria-label={name} aria-pressed={pressed} disabled={disabled}
        onMouseDown={e => e.preventDefault()} onClick={run}>{glyph}</button>)}
      <label className="tool-icon" title="Цвет текста">А<input aria-label="Цвет текста" type="color" defaultValue="#467499" onChange={e=>chain().setMark('ink',{color:e.target.value}).run()}/></label>
      <label className="tool-icon" title="Цвет выделения">▧<input aria-label="Цвет выделения" type="color" defaultValue="#f5c47e" onChange={e=>chain().setHighlight({color:e.target.value}).run()}/></label>
      <label className="tool-icon" title="Вставить PNG">▣<input aria-label="Вставить PNG" type="file" accept="image/png" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return
        try {const src=await importPng(file,library);if(!editor.isDestroyed)chain().insertContent({type:'image',attrs:{src,alt:file.name}}).run()}catch(err){setError(problem(err))}}}/></label>
    <button className="more-format" type="button" aria-expanded={expanded} onMouseDown={e=>e.preventDefault()} onClick={()=>setExpanded(!expanded)}>{expanded?'Скрыть':'Ещё'}</button></div>
    {url !== null && <form className="link-form" onSubmit={e => {
      e.preventDefault()
      let href = url.trim()
      if (href) {
        try { const parsed = new URL(href); if (!['http:', 'https:'].includes(parsed.protocol)) throw Error(); href = parsed.href }
        catch { setError('Введите полный адрес с http или https.'); return }
        if (editor.state.selection.empty && !editor.isActive('link')) {
          chain().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run()
        } else chain().extendMarkRange('link').setLink({ href }).run()
      } else chain().extendMarkRange('link').unsetLink().run()
      setUrl(null)
    }}><label>Адрес ссылки<input autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://"/></label>
      <button>Применить</button><button type="button" onClick={() => setUrl(null)}>Отмена</button>{error && <span role="alert">{error}</span>}</form>}
    {error && url===null && <p role="alert">{error}</p>}
    <EditorContent editor={editor}/>
  </div>
}
