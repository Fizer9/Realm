import {test,expect} from './fixture'
import type {Page} from '@playwright/test'

function space(page:Page,key:string){return page.locator('[data-space-link="'+key+'"]')}
test('переходы между шестью пространствами, Back, Forward и возврат в Обитель',async({page})=>{
  await page.goto('/')
  for(const key of ['library','observatory','mastery','forge','companion']){
    await space(page,key).click()
    await expect(page.locator('main.app')).toHaveAttribute('data-space',key)
    await expect(space(page,key)).toHaveAttribute('aria-current','page')
    await expect(page.locator('nav.dock')).toHaveCount(1)
    await expect(page.locator('.stage')).toBeHidden()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    const screen=page.locator('.workspace:visible')
    const box=(await screen.boundingBox())!,dock=(await page.locator('.dock').boundingBox())!
    expect(box.x).toBe(0);expect(box.y).toBe(0);expect(box.height).toBeCloseTo(dock.y,0)
    const depth=await page.evaluate(()=>history.length)
    await space(page,key).click();expect(await page.evaluate(()=>history.length)).toBe(depth)
    await space(page,'hall').click();await expect(page.locator('.stage')).toBeVisible()
  }
  await space(page,'library').click();await space(page,'observatory').click()
  await page.getByRole('button',{name:'Практика'}).click()
  await space(page,'mastery').click();await page.getByRole('textbox').fill('Уверенно провожу проверку')
  await page.goBack();await expect(page.getByRole('button',{name:'Практика'})).toHaveAttribute('aria-pressed','true')
  await page.goForward();await expect(page.getByRole('textbox')).toHaveValue('Уверенно провожу проверку')
  await page.setViewportSize({width:440,height:620})
  expect(await page.locator('.dock').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
})
test('названия полок, одинаковые подписи, сохранение поиска и прокрутки',async({page})=>{
  await page.goto('/');await space(page,'library').click()
  await page.getByRole('button',{name:'Создать шкаф',exact:true}).click()
  await page.getByLabel('Название',{exact:true}).fill('Север');await page.getByRole('button',{name:'Создать',exact:true}).click()
  const boards=page.locator('.shelf-board')
  await expect(boards).toHaveCount(2);await expect(boards.locator('span')).toHaveCount(0)
  await boards.first().hover()
  await expect(boards.first().locator('.shelf-name')).toHaveCSS('background-color','rgba(0, 0, 0, 0)')
  expect(await boards.first().evaluate(el=>getComputedStyle(el,'::before').content)).toBe('none')
  await expect(boards.first().locator('.shelf-name')).not.toHaveAttribute('title')
  const first=page.locator('.wood-shelf').first()
  const height=(await first.boundingBox())!.height
  await page.getByRole('button',{name:'Действия: Север'}).click()
  await page.getByRole('button',{name:'Добавить полку'}).click()
  await page.getByRole('button',{name:'Создать',exact:true}).click()
  await expect(boards).toHaveCount(3);await expect(boards.locator('span')).toHaveCount(0)
  const title='Материалы наблюдений '.repeat(9).trim()
  for(const row of [boards.first(),boards.nth(1)]){
    await row.locator('.item-more').click();await page.getByRole('button',{name:'Добавить название'}).click()
    await page.getByLabel('Название',{exact:true}).fill(title);await page.getByRole('button',{name:'Сохранить',exact:true}).click()
    await expect(row.locator('span')).toHaveText(title)
  }
  expect((await first.boundingBox())!.height).toBe(height)
  expect(await boards.first().locator('span').evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true)
  await boards.first().locator('.item-more').click();await page.getByRole('button',{name:'Изменить название'}).click()
  await page.getByLabel('Название',{exact:true}).fill('Лес');await page.getByRole('button',{name:'Сохранить',exact:true}).click()
  await boards.first().locator('.item-more').click();await page.getByRole('button',{name:'Удалить название',exact:true}).click()
  await page.getByRole('dialog').getByRole('button',{name:'Удалить название',exact:true}).click()
  await expect(boards.first().locator('span')).toHaveCount(0);await expect(boards.nth(1).locator('span')).toHaveText(title)
  await page.setViewportSize({width:760,height:490})
  const gallery=page.locator('.case-gallery'),search=page.getByLabel('Поиск по библиотеке')
  await search.fill('астральные карты')
  const top=await gallery.evaluate(el=>{el.scrollTop=130;return el.scrollTop})
  expect(top).toBeGreaterThan(0)
  await space(page,'hall').click();await space(page,'forge').click();await space(page,'library').click()
  await expect(search).toHaveValue('астральные карты');expect(await gallery.evaluate(el=>el.scrollTop)).toBe(top)
})
test('незавершённое редактирование переживает отказ записи и переход между пространствами',async({page})=>{
  await page.addInitScript(()=>{
    const place={parent:null,order:'8',theme:'walnut'}
    const c={id:'c',title:'Шкаф',place,revision:1,etag:'c'}
    const shelf={...c,id:'s',title:'',place:{...place,parent:'c'}}
    const book={...c,id:'b',title:'Орбиты',place:{...place,parent:'s'}}
    const meta={id:'p',grimoireId:'b',title:'Марс',revision:1,updatedAt:new Date().toISOString()}
    let lists=0,attempts=0
    Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd:string,p:{op:string,args:{body:string}})=>{
      if(cmd==='plugin:event|listen')return 1
      if(p?.op==='list'){document.body.dataset.lists=String(++lists);return {cases:[c],shelves:[shelf],books:[book],pages:[meta],trash:[],root:'fixture'}}
      if(p?.op==='open')return {meta,body:'Начало',etag:'a',words:1}
      if(p?.op==='save'){
        if(!attempts++)throw Error('Диск временно недоступен')
        document.body.dataset.saved=p.args.body
        return {meta:{...meta,revision:2},etag:'v2',body:p.args.body,words:2}
      }
      return {bound:false,conflicts:[]}
    }}})
  })
  await page.goto('/');await space(page,'library').click();await page.getByRole('button',{name:'Орбиты',exact:true}).click()
  const editor=page.getByRole('textbox',{name:'Текст редактора'})
  await expect(editor).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(space(page,'observatory')).toBeVisible()
  await editor.fill('Новая орбита')
  const lists=await page.locator('body').getAttribute('data-lists')
  await space(page,'observatory').click();await space(page,'library').click()
  await expect(editor).toContainText('Новая орбита')
  const alert=page.getByRole('alert')
  await expect(alert).toContainText('Диск временно недоступен')
  await expect(alert).toHaveCSS('position','absolute')
  await expect(alert.getByRole('button',{name:'Повторить',exact:true})).toBeVisible()
  await editor.press('Control+s');await expect(page.locator('body')).toHaveAttribute('data-saved',/Новая орбита/)
  expect(await page.locator('body').getAttribute('data-lists')).toBe(lists)
})
