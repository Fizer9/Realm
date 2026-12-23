import {test,expect} from './fixture'
import type {Page} from '@playwright/test'
import {defaults} from '../../src/domain/collection'
import {finishBook} from '../../src/domain/appearance'

const sample=[
  'За перевалом мы впервые увидели море. У самой кромки льда вода была тёмно-синей, а дальше, до горизонта, переливалась серебром.',
  'К вечеру ветер стих. На фоне светлого неба проступили огни старого маяка.',
  '## Записи на полях',
  '> В ясную ночь север можно найти по трём звёздам над башней.',
  '- Проверить глубину у причала\n- Нанести на карту путь к островам',
  'В журнале остались <span style="color:#173052">следы чернил</span> и <mark data-color="#ffe29d">координаты бухты</mark>.',
].join('\n\n')

async function openReader(page:Page,stress=false){
  await page.addInitScript(({appearance,body,stress})=>{
    const item=(id:string,parent:string|null,title:string,place={})=>({id,title,etag:id,revision:1,place:{parent,order:'8',...place}})
    const pages=['Стеклянное море','Старый маяк','Морские пути','Ветер с севера','Полевой дневник','Карта островов'].map((title,i)=>({
      id:'p'+i,grimoireId:'book',revision:1,title,createdAt:'2026-01-0'+(i+1),
      parentId:i===1||i===2?'p0':undefined,links:i===0?['p5']:[]
    }))
    if(stress){
      for(let i=1;i<pages.length;i++)pages[i].parentId=pages[i-1].id
      pages[5].title='Карта '+ 'северных островов '.repeat(12)
    }
    const data={root:'test',cases:[item('c',null,'Шкаф')],shelves:[item('s','c','Карты')],books:[item('book','s','Атлас Севера',{appearance})],pages,trash:[]}
    Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},
      invoke:async(cmd:string,p:{op?:string;args:{id:string}})=>{
        if(cmd==='plugin:event|listen')return 1
        if(p?.op==='list')return structuredClone(data)
        if(p?.op==='open')return {meta:pages.find(m=>m.id===p.args.id),body,etag:p.args.id}
        if(p?.op==='image'){
          const canvas=document.createElement('canvas')
          canvas.width=1600
          canvas.height=400
          return canvas.toDataURL().split(',')[1]
        }
        if(p?.op==='save')throw Error('Вид страницы не должен менять запись')
        return {bound:false,conflicts:[]}
      }
    }})
  },{appearance:finishBook(defaults,'observatory'),stress,body:stress?
    sample+'\n\n## '+'А'.repeat(150)+'\n\n1. Первая\n2. Вторая\n\n- Север\n- Юг\n\n![Карта](../../attachments/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png)':sample})
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  await page.getByRole('button',{name:'Атлас Севера',exact:true}).click()
  await expect(page.locator('.manuscript .tiptap h2').first()).toHaveText('Записи на полях')
}

async function capture(page:Page,name:string){
  if(process.env.REALM_CAPTURE_READER)await page.screenshot({path:'.tools/reader-'+name+'.png',animations:'disabled'})
}

async function settings(page:Page){
  await page.getByRole('button',{name:'Действия записи'}).click()
  await page.getByRole('button',{name:'Вид страницы'}).click()
  return page.getByRole('dialog',{name:'Вид страницы'})
}

test('paper preview, width and reset preserve ink and text',async({page})=>{
  await openReader(page)
  const ink=page.locator('.tiptap [data-ink]')
  const colour=()=>ink.evaluate(el=>getComputedStyle(el).color)
  const initial=await colour()
  await capture(page,'day')
  const dialog=await settings(page)
  await expect(dialog.locator('.paper-sample p')).toHaveCount(2)
  await dialog.getByRole('radio',{name:'Узкая'}).check()
  await dialog.getByRole('radio',{name:'Ночной режим'}).check()
  await dialog.getByRole('radio',{name:'20 px'}).check()
  await expect(page.locator('.sheet')).toHaveCSS('max-width','640px')
  await expect(dialog.locator('.paper-sample')).toHaveCSS('font-size','20px')
  await expect(dialog.locator('.width-guide')).toHaveText('640 px')
  await capture(page,'settings')
  await dialog.getByRole('button',{name:'Готово'}).click()
  await expect(ink).toHaveAttribute('data-ink','#173052')
  expect(await colour()).not.toEqual(initial)
  await expect(page.locator('.tiptap mark')).toHaveAttribute('data-color','#ffe29d')
  await page.getByRole('button',{name:'Показать панель форматирования'}).click()
  await expect(page.locator('.toolbar [data-command=link]')).toBeVisible()
  expect(await page.locator('.toolbar').evaluate(el=>el.clientHeight)).toBeLessThan(50)
  await capture(page,'night')
  await settings(page)
  await dialog.getByRole('button',{name:'Сбросить настройки'}).click()
  await expect(dialog.getByRole('radio',{name:'18 px'})).toBeChecked()
  await expect(dialog.getByRole('radio',{name:'Обычная'})).toBeChecked()
  await dialog.getByRole('button',{name:'Готово'}).click()
  expect(await colour()).toEqual(initial)
  await expect(page.locator('.sheet')).toHaveCSS('max-width','820px')
  await expect(page.locator('.library-error')).toHaveCount(0)
})

test('the editor opens in writing mode with the book title and the same paper',async({page})=>{
  await openReader(page)
  const toc=page.locator('.book-toc')
  const title=page.locator('.reader-nav h3')
  const expand=page.getByRole('button',{name:'Показать панель форматирования'})
  const paper=()=>page.locator('.manuscript,.sheet').evaluateAll(nodes=>nodes.map(el=>{
    const style=getComputedStyle(el)
    return [style.background,style.boxShadow]
  }))
  await expect(title).toHaveText('Атлас Севера')
  await expect(title).toBeVisible()
  await expect(page.getByRole('button',{name:'Выйти',exact:true})).toHaveCount(0)
  await expect(page.locator('.dock')).toBeHidden()
  await expect(toc).toHaveCount(0)
  await expect(expand).toBeVisible()
  const initial=await paper()
  await capture(page,'focus')
  await page.getByRole('button',{name:'Действия записи'}).click()
  await page.getByRole('button',{name:'Выйти из режима письма'}).click()
  await expect(page.locator('.dock')).toBeVisible()
  expect(await paper()).toEqual(initial)
  await expect(toc.locator('[data-child=true]')).toHaveCount(2)
  await expect(toc.locator('[aria-current=page]')).toContainText('Стеклянное море')
  await page.getByRole('button',{name:'Свернуть панель форматирования'}).click()
  await expect(page.getByRole('button',{name:'Жирный',exact:true})).toHaveCount(0)
  await toc.getByRole('button',{name:'Старый маяк'}).click()
  await expect(toc.locator('[aria-current=page]')).toContainText('Старый маяк')
  await page.getByRole('button',{name:'Показать панель форматирования'}).click()
  await expect(page.getByRole('button',{name:'Жирный',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Действия записи'}).click()
  await page.getByRole('button',{name:'Режим письма'}).click()
  await expect(toc).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Показать панель форматирования'})).toBeVisible()
  await page.getByRole('button',{name:'Содержание'}).click()
  await expand.click()
  await page.keyboard.press('Escape')
  await expect(toc.locator('[aria-current=page]')).toContainText('Старый маяк')
  await expect(page.getByRole('button',{name:'Жирный',exact:true})).toBeVisible()
  await expect(page.locator('.dock')).toBeVisible()
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click()
  await page.getByRole('button',{name:'Атлас Севера',exact:true}).click()
  await expect(page.getByLabel('Название записи')).toHaveValue('Старый маяк')
  await expect(page.locator('.dock')).toBeHidden()
  await expect(expand).toBeVisible()
  await expect(toc).toHaveCount(0)
})

test('compact controls and long text fit small screens',async({page})=>{
  await page.setViewportSize({width:390,height:780})
  await openReader(page)
  const overflow=()=>page.locator('.manuscript,.toolbar,.dialog-body').evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className))
  await capture(page,'phone')
  await expect(page.locator('.reader-nav h3')).toBeVisible()
  await page.getByRole('button',{name:'Показать панель форматирования'}).click()
  await page.getByRole('button',{name:'Ещё',exact:true}).click()
  expect(await overflow()).toEqual([])
  await capture(page,'phone-tools')
  await page.getByRole('button',{name:'Скрыть',exact:true}).click()
  const dialog=await settings(page)
  await dialog.getByRole('radio',{name:'26 px'}).check()
  await capture(page,'phone-settings')
  await page.setViewportSize({width:320,height:568})
  await expect(dialog.getByRole('button',{name:'Готово'})).toBeInViewport()
  expect(await overflow()).toEqual([])
  await dialog.getByRole('button',{name:'Готово'}).click()
  await expect(page.locator('.tiptap')).toHaveCSS('font-size','26px')
  expect(await overflow()).toEqual([])
  await page.getByRole('button',{name:'Содержание'}).click()
  await page.locator('.related-entries').getByRole('button',{name:'Карта островов'}).click()
  await expect(page.locator('.book-toc')).toHaveCount(0)
  await expect(page.getByLabel('Название записи')).toHaveValue('Карта островов')
})

test('colour tools reflect the selection and reopen the original ink after a theme change',async({page})=>{
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  const dialog=page.getByRole('dialog')
  async function create(name:string){
    await dialog.getByLabel('Название',{exact:true}).fill(name)
    await dialog.getByRole('button',{name:'Создать',exact:true}).click()
    await expect(dialog).toBeHidden()
  }
  await page.getByRole('button',{name:'Создать шкаф',exact:true}).click()
  await create('Архив')
  await page.locator('.place-new').first().click()
  await create('Полярная звезда')
  await page.getByRole('button',{name:'Показать панель форматирования'}).click()
  const editor=page.getByRole('textbox',{name:'Текст редактора'})
  await editor.fill('Север')
  await editor.press('Control+a')
  const ink=page.getByLabel('Цвет текста',{exact:true})
  const highlight=page.getByLabel('Цвет выделения',{exact:true})
  await ink.fill('#234567')
  await expect(editor.locator('[data-ink]')).toHaveAttribute('data-ink','#234567')
  await highlight.fill('#352458')
  await expect(editor.locator('mark')).toHaveAttribute('data-color','#352458')
  await editor.press('Control+s')
  await expect(page.locator('.reader-nav [data-tone=saved]')).toBeVisible()
  await page.getByRole('button',{name:'Действия страницы'}).click()
  await page.getByRole('button',{name:'Вид страницы'}).click()
  await dialog.getByRole('radio',{name:'Ночной режим'}).check()
  await dialog.getByRole('button',{name:'Готово'}).click()
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click()
  await page.locator('.shelf-book').click()
  await expect(editor).toHaveText('Север')
  await page.getByRole('button',{name:'Показать панель форматирования'}).click()
  await editor.press('Control+a')
  await expect(ink).toHaveValue('#234567')
  await expect(highlight).toHaveValue('#352458')
  await expect(editor.locator('mark')).toHaveCSS('color','rgb(255, 243, 219)')
  await expect(page.getByRole('button',{name:'Выделение · Жирный'})).toBeVisible()
  await capture(page,'selection')
})

test('deep sections, large images and headings stay within the page at maximum size',async({page})=>{
  await openReader(page,true)
  const dialog=await settings(page)
  await dialog.getByRole('radio',{name:'26 px'}).check()
  await dialog.getByRole('button',{name:'Готово'}).click()
  const image=page.getByRole('img',{name:'Карта'})
  await expect(image).toHaveJSProperty('naturalWidth',1600)
  await page.getByRole('button',{name:'Содержание'}).click()
  await page.locator('.book-toc ol button').last().click()
  await expect(page.locator('.book-toc [aria-current=page]')).toContainText('северных островов')
  for(const width of [1050,390]){
    await page.setViewportSize({width,height:700})
    expect(await page.locator('.tiptap').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    expect(await image.evaluate(el=>el.clientWidth<=el.parentElement!.clientWidth)).toBe(true)
    if(width===390)await page.getByRole('button',{name:'Содержание'}).click()
    expect(await page.locator('.book-toc').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  }
})
