import {test,expect} from './fixture'
import {defaults} from '../../src/domain/collection'
import {finishes} from '../../src/domain/appearance'
import type {Page} from '@playwright/test'

async function newBook(page:Page){
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  await page.getByRole('button',{name:'Создать шкаф',exact:true}).click()
  const dialog=page.getByRole('dialog')
  await dialog.getByLabel('Название',{exact:true}).fill('Архив')
  await dialog.getByLabel('Материал').selectOption('birch')
  await dialog.getByRole('button',{name:'Создать',exact:true}).click()
  await page.locator('.place-new').first().click()
  return dialog
}

async function capture(page:Page,name:string){
  if(process.env.REALM_CAPTURE_DESIGN)await page.screenshot({path:'.tools/book-'+name+'.png',animations:'disabled'})
}

test('переплёт, сравнение, размеры и отмена',async({page})=>{
  const d=await newBook(page)
  const preview=d.locator('.design-front .binding')
  await expect(preview).toBeVisible()
  await expect(d.getByLabel('Название',{exact:true})).toBeFocused()
  await d.getByLabel('Название',{exact:true}).fill('Северное сияние')
  await d.getByRole('radio',{name:'Обсерватория'}).check()
  await expect(preview).toHaveClass(/filigree/)
  await capture(page,'desktop')
  await d.getByRole('button',{name:'Сравнить'}).click()
  await expect(preview).toHaveClass(/bands/)
  await d.getByRole('button',{name:'К изменениям'}).click()
  await d.locator('summary').click()
  const hex=d.getByLabel('Переплёт HEX')
  await hex.fill('oops')
  await expect(d.getByRole('alert')).toBeVisible()
  await expect(preview).toHaveCSS('--leather','#283d64')
  await hex.fill('#804040')
  await expect(preview).toHaveCSS('--leather','#804040')
  await d.getByRole('button',{name:'Сбросить · Цвета'}).click()
  await expect(hex).toHaveValue('#315b62')
  await d.getByRole('radio',{name:'Иней'}).check()
  await d.getByRole('radio',{name:'Без символа'}).check()
  await expect(preview.locator('.sigil')).toHaveCount(0)
  await d.getByLabel('Толщина').selectOption('manual')
  await d.getByLabel('Ширина в пикселях').fill('32')
  await d.getByLabel('Толщина').selectOption('auto')
  await d.getByLabel('Толщина').selectOption('manual')
  await expect(d.getByRole('slider')).toHaveValue('32')
  await capture(page,'details')
  await d.getByLabel('Сразу открыть').uncheck()
  await d.getByRole('button',{name:'Создать',exact:true}).click()
  const book=page.locator('.shelf-book')
  await expect(book.locator('.binding')).toHaveCSS('width','32px')
  await expect(book.locator('.spine-title')).toHaveCSS('background-color','rgba(0, 0, 0, 0)')
  await book.click({button:'right'})
  await d.getByRole('button',{name:'Оформление книги'}).click()
  await expect(hex).toHaveValue('#456582')
  await d.getByRole('radio',{name:'Гербарий'}).check()
  await d.getByLabel('Название',{exact:true}).fill('И'.repeat(250))
  await d.getByLabel('Описание').fill('Описание книги')
  await d.getByRole('button',{name:'Вернуть исходное оформление'}).click()
  await expect(d.getByLabel('Описание')).toHaveValue('Описание книги')
  await expect(preview.locator('.spine-title')).toHaveText('И'.repeat(250))
  await expect(preview).toHaveCSS('--leather','#456582')
  await expect(preview.locator('.spine-title')).toHaveCSS('background-color','rgba(0, 0, 0, 0)')
  await capture(page,'long')
  await d.getByRole('button',{name:'Отмена'}).click()
  await expect(book.locator('.binding')).toHaveCSS('--leather','#456582')
})

test('сбой записи сохраняет выбранный переплёт, повтор и сохранение без изменений',async({page})=>{
  await page.setViewportSize({width:960,height:540})
  await page.addInitScript(appearance=>{
    const item=(id:string,title:string,parent:string|null,extra={})=>({id,title,revision:1,etag:id,place:{parent,order:'8',...extra}})
    const book=item('book','Дневник','shelf',{appearance})
    const data={root:'test',cases:[item('case','Архив',null)],shelves:[item('shelf','Заметки','case')],books:[book],pages:[],trash:[]}
    const writes:unknown[]=[]
    Object.assign(window,{writes,__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},
      invoke:async(cmd:string,p:{op?:string;args?:unknown})=>{
        if(cmd==='plugin:event|listen')return 1
        if(p?.op==='list')return structuredClone(data)
        if(p?.op==='furniture'){
          writes.push(p.args)
          if(writes.length===1)throw Error('Не удалось записать книгу')
          Object.assign(book,p.args,{revision:2,etag:'v2'})
          return structuredClone(book)
        }
        return {bound:false,conflicts:[]}
      }
    }})
  },defaults)
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  const book=page.locator('.shelf-book'),dialog=page.getByRole('dialog')
  const edit=async()=>{
    await book.click({button:'right'})
    await dialog.getByRole('button',{name:'Оформление книги'}).click()
  }
  await edit()
  await dialog.getByRole('radio',{name:'Угли'}).check()
  const save=dialog.getByRole('button',{name:'Сохранить',exact:true})
  await expect(save).toBeInViewport()
  await save.click()
  await expect(dialog.getByRole('alert')).toContainText('Не удалось записать книгу')
  await expect(dialog.getByRole('radio',{name:'Угли'})).toBeChecked()
  await expect(book.locator('.binding')).toHaveCSS('--leather',defaults.binding)
  await save.click()
  await expect(book.locator('.binding')).toHaveCSS('--leather',finishes.ember.binding)
  await edit()
  await save.click()
  await expect(dialog).toHaveCount(0)
  const writes=await page.evaluate(()=>Reflect.get(window,'writes'))
  expect(writes).toHaveLength(2)
  expect(writes[0]).toEqual(writes[1])
})

test('мобильная полка сохраняет ширину книги и область касания',async({page})=>{
  await page.setViewportSize({width:390,height:760})
  const d=await newBook(page)
  await d.getByLabel('Название',{exact:true}).fill('Заметки путешественника')
  await capture(page,'phone-start')
  await d.getByRole('radio',{name:'Угли'}).check()
  await capture(page,'phone')
  await d.locator('summary').click()
  await d.getByRole('radio',{name:'Лист'}).check()
  await capture(page,'phone-detail')
  expect(await d.locator('.dialog-body').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await expect(d.locator('footer .primary')).toBeInViewport()
  await d.getByLabel('Сразу открыть').uncheck()
  await d.locator('footer .primary').click()
  const book=page.locator('.shelf-book')
  await expect(book.locator('.binding')).toHaveCSS('width','16px')
  expect(await book.evaluate(b=>b.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44)
})

test('интервалы между абзацами и переносы после сохранения',async({page})=>{
  const d=await newBook(page)
  await d.getByLabel('Название',{exact:true}).fill('Поход')
  await d.locator('footer .primary').click()
  const editor=page.getByRole('textbox',{name:'Текст редактора'})
  await editor.fill('Раз')
  await editor.press('End')
  await editor.press('Enter')
  await page.keyboard.insertText('Два')
  await editor.press('Shift+Enter')
  await page.keyboard.insertText('Три')
  await editor.press('Enter')
  await editor.press('Enter')
  await page.keyboard.insertText('Пять')
  const paragraphs=editor.locator(':scope > p')
  await expect(paragraphs).toHaveCount(4)
  for(const size of [16,18,26]){
    const gap=await editor.evaluate((el,size)=>{
      el.style.setProperty('--text-size',size+'px')
      return el.children[1].getBoundingClientRect().top-el.children[0].getBoundingClientRect().bottom
    },size)
    expect(gap).toBeCloseTo(size*.25,1)
  }
  await editor.press('Control+s')
  await expect(page.getByRole('status').filter({hasText:'Сохранено'})).toBeVisible()
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click()
  await page.locator('.shelf-book').click()
  await expect(paragraphs).toHaveCount(4)
  await expect(paragraphs.nth(1).locator('br')).toHaveCount(1)
  await expect(paragraphs.nth(2)).toHaveText('')
  await expect(paragraphs.last()).toHaveText('Пять')
  await capture(page,'paragraphs')
})

test('оформление собрания и номера томов в разных представлениях',async({page})=>{
  await page.addInitScript(({defaults,finishes})=>{
    const item=(id:string,title:string,parent:string|null,order:string,extra={})=>({id,title,revision:1,etag:id,place:{parent,order,...extra}})
    const books=[
      item('b','Травы','s','1',{appearance:{...defaults,...finishes.herbarium,form:'book',height:'tall',thickness:'manual',manualWidth:41}}),
      item('a','Атлас','s','2',{appearance:{...defaults,...finishes.observatory,form:'volumes'}}),
      item('d','Дневник исследователя','s','3',{appearance:{...defaults,...finishes.ember,height:'large',thickness:'manual',manualWidth:64}}),
      item('e','Карта','s','4',{appearance:{...defaults,form:'scroll',height:'pocket',thickness:'manual',manualWidth:26}}),
      item('f','Узкий корешок','s','5',{appearance:defaults}),
      item('g','Север','s','6',{appearance:{...defaults,...finishes.frost,height:'tall',thickness:'manual',manualWidth:52}}),
      ...[1,10,100].map((n,i)=>item('v'+n,['Луна','Ветер','Северная звезда'][i],'a',String(i+1),{
        volumeNumber:n,appearance:{...defaults,...finishes.frost,form:'volume',height:['tall','normal','large'][i],thickness:'manual',manualWidth:[40,16,58][i]}
      }))
    ]
    const data={root:'test',cases:[item('c','Архив',null,'1',{theme:'walnut'})],shelves:[item('s','Карты','c','1')],books,pages:[],trash:[]}
    Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd:string,p:{op?:string})=>{
      if(cmd==='plugin:event|listen')return 1
      if(p?.op==='list')return structuredClone(data)
      return {bound:false,conflicts:[]}
    }}})
  },{defaults,finishes})
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  const atlas=page.locator('[data-id=a]')
  await expect(atlas.locator('.volume-number')).toHaveText(['1','10','100'])
  for(const spine of await atlas.locator('.volume').all()){
    const number=await spine.locator('.volume-number').boundingBox()
    const title=await spine.locator('.spine-title').boundingBox()
    const foot=await spine.locator('.binding-foot').boundingBox()
    expect(number!.y).toBeGreaterThanOrEqual(title!.y+title!.height)
    expect(number!.y+number!.height).toBeLessThanOrEqual(foot!.y)
  }
  await capture(page,'shelf')
  if(process.env.REALM_CAPTURE_DESIGN){
    const alternate=await page.addStyleTag({content:'.shelf-book .spine-title{transform:none}'})
    await capture(page,'downwards')
    await alternate.evaluate(style=>style.parentNode?.removeChild(style))
  }
  await atlas.click({button:'right'})
  await page.getByRole('button',{name:'Оформление собрания'}).click()
  const members=page.locator('.design-target .volume')
  await expect(members).toHaveCount(3)
  await page.getByRole('radio',{name:'Угли'}).check()
  await expect(members.last()).toHaveCSS('--series',finishes.ember.binding)
  await expect(members.last()).toHaveCSS('--leather',finishes.frost.binding)
  await capture(page,'collection')
  await page.keyboard.press('Escape')
  await atlas.click()
  const cover=page.locator('.volume-grid .binding').last()
  await expect(cover.locator('.volume-number')).toHaveText('100')
  await expect(cover).toHaveCSS('--series',finishes.observatory.binding)
  await capture(page,'grid')
  await page.locator('.volume-cover').last().click()
  const toggle=page.getByRole('button',{name:'Содержание',exact:true})
  if(await toggle.getAttribute('aria-pressed')==='false')await toggle.click()
  await expect(page.locator('.book-toc .volume-number')).toHaveText('100')
  await expect(page.locator('.book-toc .binding')).toHaveCSS('--series',finishes.observatory.binding)
})
