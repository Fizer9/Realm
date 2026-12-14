import { describe,expect,it } from 'vitest'
import { checkedMarkdown,editable,parse,serialize } from '../../src/storage/markdown'
import type { JSONContent } from '@tiptap/react'

describe('Markdown на диске',()=>{
  it('сохраняет заголовки, цитаты, списки, кириллицу и относительный путь PNG',()=>{
    const text='# Знания\n\n> Настоящая цитата\n\n- Один\n- Два\n\n1. Первый\n2. Второй\n\n![Звезда](../../attachments/550e8400-e29b-41d4-a716-446655440000.png)'
    expect(checkedMarkdown(parse(text))).toBe(text)
  })
  it.each(['**Жирный**','*Курсив*','~~Зачёркнуто~~','<u>Подчёркнуто</u>','<mark data-color="#f5c47e">Цвет</mark>','<span style="color:#234567">Чернила</span>','[Moodle](https://example.org/)'])('восстанавливает %s',value=>{
    expect(editable(value)).toBe(true)
    expect(parse(value).content?.[0].content?.[0].marks).toHaveLength(1)
    expect(checkedMarkdown(parse(value))).toBe(value)
  })
  it('сохраняет совмещённые стили и литералы Markdown',()=>{
    const doc:JSONContent={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Текст и *звёзды*',marks:[{type:'bold'},{type:'italic'},{type:'underline'},{type:'highlight',attrs:{color:'#123456'}}]}]}]}
    const stored=checkedMarkdown(doc)
    expect(checkedMarkdown(parse(stored))).toBe(stored)
  })
  it('сохраняет неподдерживаемый исходник без визуальной перезаписи',()=>{
    expect(editable('<table><tr><td>данные</td></tr></table>')).toBe(false)
    expect(editable('\x60\x60\x60js\nlet a = 1\n\x60\x60\x60')).toBe(false)
    expect(()=>serialize({type:'doc',content:[{type:'table'}]})).toThrow()
  })
})

