import { useMemo, useState } from 'react'
import { BubbleMenu } from '@tiptap/react/menus'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {Icon,type paths} from './Icon'
import type { JSONContent } from '@tiptap/react'
import { Attachment, Ink, PageHighlight } from './editorExtensions'
import {useLibrary,problem,importPng} from './library'
import { escapeLayers, useEscape } from '../navigation/useSpaces'

// Tiptap dispatches a transaction when the options identity changes.
const selectionOptions={placement:'bottom',offset:8,flip:{padding:8},shift:{padding:8}} as const

function useExtensions(){
  const {image}=useLibrary()
  return useMemo(()=>[StarterKit.configure({code:false,codeBlock:false,link:{openOnClick:false,autolink:false}}),
  PageHighlight,Ink,Attachment(image)],[image])
}

export function GrimoirePreview({content}:{content:JSONContent}){
  const editor=useEditor({extensions:useExtensions(),content,editable:false,editorProps:{attributes:{lang:'ru'}}})
  return <EditorContent editor={editor}/>
}

export function Grimoire({ draft, save, collapsed, toggleToolbar }: { collapsed:boolean; toggleToolbar:()=>void;  draft: JSONContent; save: (value: JSONContent) => void }) {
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
  type Command={
    name:string;icon:keyof typeof paths;pressed?:boolean;run:()=>unknown
    disabled?:boolean;shortcut?:string;quick?:boolean;selection?:boolean;divider?:boolean
  }
  const ink=editor.getAttributes('ink').color??'#467499'
  const highlight=editor.getAttributes('highlight').color??'#f5c47e'
  const commands:Command[]=[
    {name:'Заголовок',icon:'heading',pressed:editor.isActive('heading'),run:()=>chain().toggleHeading({level:2}).run(),quick:true},
    {name:'Жирный',icon:'bold',pressed:editor.isActive('bold'),run:()=>chain().toggleBold().run(),shortcut:'Ctrl+B',quick:true,selection:true},
    {name:'Курсив',icon:'italic',pressed:editor.isActive('italic'),run:()=>chain().toggleItalic().run(),shortcut:'Ctrl+I',quick:true,selection:true},
    {name:'Подчёркивание',icon:'underline',pressed:editor.isActive('underline'),run:()=>chain().toggleUnderline().run(),shortcut:'Ctrl+U',selection:true},
    {name:'Зачёркивание',icon:'strike',pressed:editor.isActive('strike'),run:()=>chain().toggleStrike().run(),shortcut:'Ctrl+Shift+S'},
    {name:'Маркированный список',icon:'contents',pressed:editor.isActive('bulletList'),run:()=>chain().toggleBulletList().run(),quick:true,divider:true},
    {name:'Нумерованный список',icon:'ordered',pressed:editor.isActive('orderedList'),run:()=>chain().toggleOrderedList().run()},
    {name:'Цитата',icon:'quote',pressed:editor.isActive('blockquote'),run:()=>chain().toggleBlockquote().run()},
    {name:'Ссылка',icon:'link',pressed:editor.isActive('link'),selection:true,run:()=>{
      setError('');setExpanded(false);setUrl(editor.getAttributes('link').href??'')
    }},
    {name:'Цветовое выделение',icon:'highlight',pressed:editor.isActive('highlight'),selection:true,divider:true,
      run:()=>chain().toggleHighlight({color:highlight}).run()},
  ]
  const history:Command[]=[
    {name:'Отменить',icon:'undo',run:()=>chain().undo().run(),disabled:!editor.can().undo(),quick:true,divider:true,shortcut:'Ctrl+Z'},
    {name:'Повторить',icon:'redo',run:()=>chain().redo().run(),disabled:!editor.can().redo(),shortcut:'Ctrl+Shift+Z'},
  ]
  function button({name,icon,pressed,run,disabled,shortcut,quick,divider}:Command,selection=false){
    return <button key={icon} type="button" data-command={icon} data-main={!!quick} data-divider={!selection&&divider}
      aria-label={selection?'Выделение · '+name:name} title={shortcut?name+' ('+shortcut+')':name}
      aria-pressed={pressed} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={run}>
      <Icon name={icon}/>
    </button>
  }
  const toggleLabel=collapsed?'Показать панель форматирования':'Свернуть панель форматирования'
  return <div className="book-page">
    <BubbleMenu editor={editor} options={selectionOptions} className="selection-menu" role="group" aria-label="Выделенный текст">
      {commands.filter(c=>c.selection).map(c=>button(c,true))}
    </BubbleMenu>
    <div className="paper-tools">
      <div className="toolbar" data-expanded={expanded} data-collapsed={collapsed} role="group" aria-label="Форматирование">
        {!collapsed&&<>
          {commands.map(c=>button(c))}
          <label className="tool-icon" title="Цвет текста"><Icon name="ink"/><i style={{backgroundColor:ink}}/>
            <input aria-label="Цвет текста" type="color" value={ink} onChange={e=>chain().setMark('ink',{color:e.target.value}).run()}/></label>
          <label className="tool-icon" title="Цвет выделения"><span className="highlight-swatch" style={{backgroundColor:highlight}}/>
            <input aria-label="Цвет выделения" type="color" value={highlight} onChange={e=>chain().setHighlight({color:e.target.value}).run()}/></label>
          <label className="tool-icon" title="Вставить PNG"><Icon name="image"/><input aria-label="Вставить PNG" type="file" accept="image/png" onChange={async e=>{
            const file=e.target.files?.[0];e.target.value='';if(!file)return
            try {
              setError('')
              const src=await importPng(file,library)
              if(!editor.isDestroyed)chain().insertContent({type:'image',attrs:{src,alt:file.name}}).run()
            }catch(err){setError(problem(err))}
          }}/></label>
          {history.map(c=>button(c))}
          <button className="more-format" type="button" aria-expanded={expanded} onMouseDown={e=>e.preventDefault()} onClick={()=>setExpanded(!expanded)}>{expanded?'Скрыть':'Ещё'}</button>
        </>}
        <button className="toggle-format" type="button" title={toggleLabel} aria-label={toggleLabel} aria-expanded={!collapsed}
          onMouseDown={e=>e.preventDefault()} onClick={()=>{setExpanded(false);toggleToolbar()}}>
          {collapsed&&<Icon name="type"/>}<Icon name={collapsed?'down':'up'}/>
        </button>
      </div>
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
      setError('');setUrl(null)
    }}><label>Адрес ссылки<input autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://"/></label>
      <button>Применить</button><button type="button" onClick={() => {setError('');setUrl(null);editor.commands.focus()}}>Отмена</button>{error && <span role="alert">{error}</span>}</form>}
    {error && url===null && <p role="alert">{error}</p>}
    </div>
    <EditorContent editor={editor}/>
  </div>
}
