import {test,expect} from './fixture'
import type {Page} from '@playwright/test'
import {defaults} from '../../src/domain/collection'

type Meta={id:string;grimoireId:string;title:string;revision:number;createdAt:string}
type Item={id:string;title:string;etag:string;revision:number;place:{parent:string|null;order:string;volumeNumber?:number;appearance?:unknown}}
type Entry={meta:Meta;body:string;etag:string;words:number}
const long=Array.from({length:40},(_,i)=>'## Глава '+(i+1)+'\n\n'+'Строка текста. '.repeat(20).trim()).join('\n\n')

// A catalog behind the Tauri bridge: a case, two shelves, a grimoire of three pages and a collection of one volume.
async function catalogue(page:Page){
  await page.addInitScript(({appearance,long})=>{
    const item=(id:string,parent:string|null,title:string):Item=>({id,title,etag:id,revision:1,place:{parent,order:'8',appearance}})
    const c=item('c',null,'Шкаф');c.place={parent:null,order:'8'}
    const shelf=item('s','c','Север'),south=item('z','c','Юг'),book=item('b','s','Орбиты')
    const atlas=item('v','s','Атлас'),tom=item('t','v','Том I')
    atlas.place={parent:'s',order:'9',appearance:{...appearance,form:'volumes'}}
    tom.place={parent:'v',order:'3',volumeNumber:1,appearance:{...appearance,form:'volume'}}
    const pages:Meta[]=['первая','вторая','третья'].map((n,i)=>({id:'p'+i,grimoireId:'b',title:'Орбита '+n,revision:1,createdAt:'2026-01-0'+(i+1)}))
    const entries=Object.fromEntries(pages.map(p=>[p.id,{meta:p,body:p.title.endsWith('третья')?'Короткая страница':long,etag:'a',words:1}])) as Record<string,Entry>
    Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd:string,p:{op:string;args:{id:string;title?:string;body?:string;place:Item['place']}})=>{
      if(cmd==='plugin:event|listen')return 1
      if(p?.op==='list')return structuredClone({cases:[c],shelves:[shelf,south],books:[book,atlas,tom],pages,trash:[],root:'test'})
      if(p?.op==='open')return structuredClone(entries[p.args.id])
      if(p?.op==='save'){const e=entries[p.args.id];e.body=p.args.body??'';e.meta={...e.meta,title:p.args.title??e.meta.title,revision:e.meta.revision+1};return structuredClone(e)}
      if(p?.op==='furniture'){const subject=[c,shelf,south,book,atlas,tom].find(i=>i.id===p.args.id)!;subject.place=p.args.place;return structuredClone(subject)}
      return {bound:false,conflicts:[]}
    }}})
  },{appearance:defaults,long})
}
const space=(page:Page,key:string)=>page.locator('[data-space-link="'+key+'"]')

test('лист возвращается наверх при смене страницы и хранит позицию между пространствами',async({page})=>{
  await catalogue(page)
  await page.goto('/');await space(page,'library').click()
  await page.getByRole('button',{name:'Орбиты',exact:true}).click()
  const sheet=page.locator('.manuscript'),title=page.getByLabel('Название записи')
  await expect(title).toHaveValue('Орбита первая')
  await sheet.evaluate(el=>{el.scrollTop=2000})
  expect(await sheet.evaluate(el=>el.scrollTop)).toBeGreaterThan(500)
  await page.locator('.book-toc').getByRole('button',{name:'Орбита вторая',exact:true}).click()
  await expect(title).toHaveValue('Орбита вторая')
  expect(await sheet.evaluate(el=>el.scrollTop)).toBe(0)
  await sheet.evaluate(el=>{el.scrollTop=700})
  const kept=await sheet.evaluate(el=>el.scrollTop)
  await space(page,'hall').click();await space(page,'library').click()
  await expect(page.locator('.reader')).toBeVisible()
  expect(await sheet.evaluate(el=>el.scrollTop)).toBe(kept)
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click()
  const book=page.getByRole('button',{name:'Орбиты',exact:true})
  await expect(book).toBeFocused()
  await expect(book).toBeInViewport()
  await book.press('Enter')
  await expect(title).toHaveValue('Орбита вторая')
  await expect.poll(()=>sheet.evaluate(el=>el.scrollTop)).toBe(kept)
})

test('Escape в библиотеке закрывает вложенное и уходит в Обитель вторым нажатием',async({page})=>{
  await catalogue(page)
  await page.goto('/');await space(page,'library').click()
  const app=page.locator('main.app'),hint=page.getByRole('status').filter({hasText:'Ещё раз Esc'})
  const search=page.getByLabel('Поиск по библиотеке')
  await search.fill('орб')
  await expect(page.locator('.search-results button')).toHaveCount(4)
  await search.press('Escape')
  await expect(page.locator('.search-results')).toHaveCount(0)
  await expect(search).toHaveValue('орб')
  await expect(app).toHaveAttribute('data-space','library');await expect(hint).toHaveCount(0)
  await search.press('Escape')
  await expect(hint).toBeVisible();await expect(app).toHaveAttribute('data-space','library')
  await page.keyboard.press('Escape')
  await expect(app).toHaveAttribute('data-space','hall');await expect(hint).toHaveCount(0)
  await space(page,'library').click()
  await page.getByRole('button',{name:'Орбиты',exact:true}).click()
  const editor=page.getByRole('textbox',{name:'Текст редактора'})
  await editor.fill('Новая орбита')
  await page.getByRole('button',{name:'Ссылка',exact:true}).click()
  await page.getByLabel('Адрес ссылки').fill('example.org')
  await page.getByRole('button',{name:'Применить'}).click()
  await expect(page.getByText('Введите полный адрес с http или https.')).toBeVisible()
  await page.getByLabel('Адрес ссылки').press('Escape')
  await expect(page.getByLabel('Адрес ссылки')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.reader')).toBeVisible()
  await editor.press('Escape')
  await expect(page.locator('.reader')).toHaveCount(0)
  await expect(app).toHaveAttribute('data-space','library')
  await page.getByRole('button',{name:'Орбиты',exact:true}).click()
  await expect(editor).toContainText('Новая орбита')
})

test('Escape возвращает на уровень назад из собрания томов и «Астральной связи»',async({page})=>{
  await catalogue(page)
  await page.goto('/');await space(page,'library').click()
  const app=page.locator('main.app'),hint=page.getByRole('status').filter({hasText:'Ещё раз Esc'})
  await page.getByRole('button',{name:'Атлас',exact:true}).click()
  await expect(page.locator('.volume-room')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.volume-room')).toHaveCount(0)
  await expect(app).toHaveAttribute('data-space','library');await expect(hint).toHaveCount(0)
  // a volume page returns to its collection first
  await page.getByRole('button',{name:'Атлас',exact:true}).click()
  await page.locator('.volume-cover').first().click()
  await expect(page.getByRole('button',{name:'Создать первую страницу'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.reader')).toHaveCount(0)
  await expect(page.locator('.volume-room')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.volume-room')).toHaveCount(0)
  await page.getByRole('button',{name:'Астральная связь'}).click()
  await page.getByLabel('Приватный репозиторий').focus()
  await page.keyboard.press('Escape')
  await expect(page.locator('.connection-view')).toHaveCount(0)
  await expect(app).toHaveAttribute('data-space','library');await expect(hint).toHaveCount(0)
})

test('плашка «Перемещено» не сдвигает шкафы, отменяется и исчезает через 6 секунд',async({page})=>{
  test.setTimeout(30000)
  await catalogue(page)
  await page.goto('/');await space(page,'library').click()
  const cabinet=page.locator('.bookcase'),notice=page.locator('.move-notice'),before=await cabinet.boundingBox()
  const move=async()=>{
    await page.getByRole('button',{name:'Орбиты',exact:true}).click({button:'right'})
    await page.getByRole('button',{name:'Переместить',exact:true}).click()
    await page.getByLabel('Место размещения').selectOption('z')
    await page.getByRole('dialog').getByRole('button',{name:'Переместить',exact:true}).click()
    await expect(notice).toBeVisible()
  }
  await move()
  expect(await cabinet.boundingBox()).toEqual(before)
  const north=page.locator('.shelf-space').first(),south=page.locator('.shelf-space').nth(1)
  await expect(south.getByRole('button',{name:'Орбиты',exact:true})).toHaveCount(1)
  await notice.getByRole('button',{name:'Отменить'}).click()
  await expect(notice).toHaveCount(0)
  await expect(north.getByRole('button',{name:'Орбиты',exact:true})).toHaveCount(1)
  await expect(south.getByRole('button',{name:'Орбиты',exact:true})).toHaveCount(0)
  await move()
  await expect(notice).toHaveCount(0,{timeout:9000})
})

test('moving the last item to the end does not write or offer Undo',async({page})=>{
  await catalogue(page)
  await page.goto('/')
  await space(page,'library').click()
  await page.evaluate(()=>{
    document.body.dataset.changed='no'
    window.addEventListener('realm-library-change',()=>document.body.dataset.changed='yes')
  })
  await page.getByRole('button',{name:'Атлас',exact:true}).click({button:'right'})
  const dialog=page.getByRole('dialog')
  await dialog.getByRole('button',{name:'Переместить',exact:true}).click()
  await dialog.getByRole('button',{name:'Переместить',exact:true}).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-changed','no')
  await expect(page.locator('.move-notice')).toHaveCount(0)
})
