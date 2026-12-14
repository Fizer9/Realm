import { useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import type { JSONContent } from '@tiptap/react'
import { Attachment, Ink } from '../storage/editorExtensions'
import { importPng, problem } from '../storage/client'
import { escapeLayers, useEscape } from '../navigation/useSpaces'

const initial = '<h2>Проверка Moodle API</h2><p>Какие знания стоит сохранить после сегодняшней работы?</p><ul><li>Записать наблюдение о Moodle API.</li></ul>'
export function Grimoire({ draft, save, stored=false }: { draft: JSONContent | null; save: (value: JSONContent) => void; stored?:boolean }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const editor = useEditor({
    extensions: [StarterKit.configure({ code:false,codeBlock:false,link: { openOnClick: false, autolink: false } }),
      Highlight.configure({ multicolor: true }), Ink, Attachment],
    content: draft ?? initial,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { 'aria-label': 'Страница гримуара', role: 'textbox', 'aria-multiline': 'true', lang: 'ru' } },
    onUpdate: ({ editor }) => save(editor.getJSON()),
  })
  useEscape(stored?'library':null,()=>{
    if(url===null)return
    setError('');setUrl(null);editor?.commands.focus()
    return true
  },escapeLayers.form)
  if (!editor) return null
  const chain = () => editor.chain().focus()
  const commands: [string, string, boolean | undefined, () => unknown, boolean?][] = [
    ['Заголовок', 'H₂', editor.isActive('heading'), () => chain().toggleHeading({ level: 2 }).run()],
    ['Жирный', 'Ж', editor.isActive('bold'), () => chain().toggleBold().run()],
    ['Курсив', 'К', editor.isActive('italic'), () => chain().toggleItalic().run()],
    ['Подчёркивание', 'Ч', editor.isActive('underline'), () => chain().toggleUnderline().run()],
    ['Зачёркивание', 'abc', editor.isActive('strike'), () => chain().toggleStrike().run()],
    ['Цитата', '❝', editor.isActive('blockquote'), () => chain().toggleBlockquote().run()],
    ['Цветовое выделение', '▰', editor.isActive('highlight'), () => chain().toggleHighlight({ color: '#f5c47e' }).run()],
    ['Маркированный список', '• ≡', editor.isActive('bulletList'), () => chain().toggleBulletList().run()],
    ['Нумерованный список', '1 ≡', editor.isActive('orderedList'), () => chain().toggleOrderedList().run()],
    ['Ссылка', '↗', editor.isActive('link'), () => { setError(''); setUrl(editor.getAttributes('link').href ?? '') }],
    ['Отменить', '↶', undefined, () => chain().undo().run(), !editor.can().undo()],
    ['Повторить', '↷', undefined, () => chain().redo().run(), !editor.can().redo()],
  ]
  return <div className="book-page">
    {!stored && <div className="book-heading"><span className="book-seal">❧</span><div><small>Демонстрационный гримуар</small><h3>Искусство интеграций</h3></div></div>}
    <div className="toolbar" role="group" aria-label="Форматирование">{commands.map(([name, glyph, pressed, run, disabled]) =>
      <button key={name} title={name} aria-label={name} aria-pressed={pressed} disabled={disabled}
        onMouseDown={e => e.preventDefault()} onClick={run}>{glyph}</button>)}
    {stored && <>
      <label className="tool-icon" title="Цвет текста">А<input aria-label="Цвет текста" type="color" defaultValue="#467499" onChange={e=>chain().setMark('ink',{color:e.target.value}).run()}/></label>
      <label className="tool-icon" title="Цвет выделения">▧<input aria-label="Цвет выделения" type="color" defaultValue="#f5c47e" onChange={e=>chain().setHighlight({color:e.target.value}).run()}/></label>
      <label className="tool-icon" title="Вставить PNG">▣<input aria-label="Вставить PNG" type="file" accept="image/png" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return
        try {const src=await importPng(file);if(!editor.isDestroyed)chain().insertContent({type:'image',attrs:{src,alt:file.name}}).run()}catch(err){setError(problem(err))}}}/></label>
    </>}</div>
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
    {!stored && <small className="session-note">Предпросмотр в браузере. Записи доступны до закрытия страницы.</small>}
  </div>
}
