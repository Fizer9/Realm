import { test, expect } from './fixture'
import type { Locator, Page } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function touchLibrary(page:Page) {
  await page.goto('/')
  await page.locator('[data-space-link=library]').tap()
  const create = async (title:string, book=false) => {
    const dialog=page.getByRole('dialog')
    await dialog.getByLabel('Название', {exact:true}).fill(title)
    if(book)await dialog.getByLabel('Сразу открыть').uncheck()
    await dialog.getByRole('button', {name:'Создать',exact:true}).tap()
    await expect(dialog).toBeHidden()
  }
  await page.getByRole('button', {name:'Создать шкаф'}).tap()
  await create('Путешествия')
  for(const title of ['Север','Юг']){
    await page.locator('.place-new').first().tap()
    await create(title,true)
  }
  return touchControls(page)
}

async function touchControls(page:Page){
  const client=await page.context().newCDPSession(page)
  // Use browser touch input so native scrolling can cancel a pending drag.
  async function touch(type:'touchStart'|'touchMove'|'touchEnd'|'touchCancel', el?:Locator, x=.5, y=.5){
    const r=await el?.boundingBox()
    await client.send('Input.dispatchTouchEvent',{type,touchPoints:r?[{x:r.x+r.width*x,y:r.y+r.height*y}]:[]})
  }
  const ghost=page.locator('.drag-ghost')
  async function hold(book:Locator){
    await book.scrollIntoViewIfNeeded()
    await touch('touchStart',book)
    await expect(ghost).toBeVisible()
  }
  return {touch,hold,ghost,rows:page.locator('.shelf-drop'),books:page.locator('.shelf-book')}
}

test('на телефоне изменение толщины сдвигает соседние книги без зазоров',async({page})=>{
  const {books}=await touchLibrary(page)
  const dialog=page.getByRole('dialog')
  await page.locator('.place-new').first().tap()
  await dialog.getByLabel('Название',{exact:true}).fill('Восток')
  await dialog.getByLabel('Сразу открыть').uncheck()
  await dialog.getByRole('button',{name:'Создать',exact:true}).tap()
  await expect(books).toHaveCount(3)
  const positions=()=>books.evaluateAll(items=>items.map(item=>{
    const rect=item.getBoundingClientRect()
    return [rect.left-items[0].getBoundingClientRect().left,rect.width]
  }))
  expect(await positions()).toEqual([[0,16],[16,16],[32,16]])
  await books.nth(1).tap()
  await page.getByRole('button',{name:'Действия страницы'}).tap()
  await dialog.getByRole('button',{name:'Оформление книги'}).tap()
  await dialog.getByLabel('Толщина').selectOption('manual')
  await dialog.getByLabel('Ширина в пикселях').fill('80')
  await dialog.getByRole('button',{name:'Сохранить',exact:true}).tap()
  await expect(dialog).toBeHidden()
  await page.getByRole('button',{name:'Книги',exact:true}).tap()
  await expect(books.nth(1)).toBeVisible()
  expect(await positions()).toEqual([[0,16],[16,80],[96,16]])
  await books.last().tap()
  await expect(page.locator('.reader-nav h3')).toHaveText('Восток')
})

test('горизонтальный жест по табличке переходит к соседнему шкафу',async({page})=>{
  const {touch,books}=await touchLibrary(page)
  expect(await page.locator('.shelf-board').first().evaluate(el=>getComputedStyle(el,'::before').content)).toBe('none')
  await page.locator('.new-case').tap()
  const dialog=page.getByRole('dialog')
  await dialog.getByLabel('Название',{exact:true}).fill('Архив')
  await dialog.getByRole('button',{name:'Создать',exact:true}).tap()
  await expect(dialog).toBeHidden()
  const gallery=page.locator('.case-gallery'),labels=gallery.locator('.case-crown h3')
  await gallery.evaluate(el=>el.scrollTop=0)
  await expect(labels.first()).toBeInViewport()
  await touch('touchStart',labels.first(),.95)
  await touch('touchMove',labels.first(),.05)
  await touch('touchEnd')
  await expect(labels.first()).not.toBeInViewport()
  await expect(labels.last()).toBeInViewport()
  await expect(books.first()).toHaveAccessibleName('Север')
})

test('долгое касание шкафа, полки и книги не вызывает меню и не открывает книгу',async({page})=>{
  const {touch,books}=await touchLibrary(page)
  for(const target of [page.locator('.case-crown h3'),page.locator('.case-crown .item-more'),
    page.locator('.shelf-name').first(),books.first()]){
    await touch('touchStart',target)
    await page.waitForTimeout(650)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await touch('touchEnd')
    await expect(page.locator('.drag-ghost')).toBeHidden()
    await expect(page.locator('dialog[open],.reader,.move-notice')).toHaveCount(0)
    expect(await target.evaluate(el=>getComputedStyle(el).getPropertyValue('-webkit-tap-highlight-color'))).toBe('rgba(0, 0, 0, 0)')
  }
  await page.locator('.case-crown .item-more').tap()
  await expect(page.getByRole('button',{name:'Добавить полку'})).toBeVisible()
})

test('удержание корешка, порядок книг, отмена и перенос между полками', async ({page})=>{
  const {touch,hold,ghost,rows,books}=await touchLibrary(page)
  await hold(books.first())
  await touch('touchEnd')
  await expect(ghost).toBeHidden()
  await expect(page.locator('.reader,.move-notice,dialog[open]')).toHaveCount(0)
  await hold(books.last())
  await touch('touchMove',books.first(),.2)
  await expect(page.locator('.shelf-slot[data-insert=true]')).toHaveCount(1)
  await expect(rows.first()).toHaveAttribute('data-target','true')
  await touch('touchEnd')
  await expect(books.first()).toHaveAccessibleName('Юг')
  await page.getByRole('button',{name:'Отменить',exact:true}).tap()
  await expect(books.first()).toHaveAccessibleName('Север')
  await hold(books.first())
  await touch('touchMove',rows.last())
  await expect(rows.last()).toHaveAttribute('data-target','true')
  await touch('touchEnd')
  await expect(ghost).toBeHidden()
  await expect(rows.last().locator('.shelf-book')).toHaveAccessibleName('Север')
  await page.reload()
  await expect(rows.last().locator('.shelf-book')).toHaveAccessibleName('Север')
  await books.first().tap()
  await expect(page.locator('.reader')).toBeVisible()
})

test('прокрутка с корешка, автопрокрутка при переносе и отмена касания', async ({page})=>{
  const {touch,hold,ghost,rows,books}=await touchLibrary(page)
  await page.setViewportSize({width:320,height:480})
  const gallery=page.locator('.case-gallery')
  await books.first().scrollIntoViewIfNeeded()
  const scroll=()=>gallery.evaluate(el=>el.scrollTop)
  const start=await scroll()
  // A touch during inertial scrolling stops the swipe instead of starting a hold.
  const swipe=await gallery.evaluateHandle(el=>({
    finished:new Promise<void>(resolve=>el.addEventListener('scrollend',()=>resolve(),{once:true}))
  }))
  await touch('touchStart',books.first())
  await touch('touchMove',gallery,.2,.05)
  await expect.poll(scroll).toBeGreaterThan(start)
  await touch('touchEnd')
  await swipe.evaluate(({finished})=>finished)
  await swipe.dispose()
  await expect(ghost).toBeHidden()
  await gallery.evaluate(el=>el.scrollTop=0)
  await hold(books.first())
  const before=await scroll()
  await touch('touchMove',gallery,.5,.96)
  await expect.poll(scroll).toBeGreaterThan(before+30)
  await touch('touchCancel')
  await expect(ghost).toBeHidden()
  await expect(rows.first().locator('.shelf-book')).toHaveCount(2)
  await expect(page.locator('.reader,.move-notice,dialog[open]')).toHaveCount(0)
})

test('сенсорное меню и сохранение библиотеки после перезагрузки', async ({ page }) => {
  await page.goto('/')
  const destinations = page.locator('.dock button')
  await expect(destinations).toHaveCount(6)
  for (const button of await destinations.all()) {
    const box = (await button.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  }
  await page.locator('[data-space-link=library]').tap()
  const create = async (title: string) => {
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Название', { exact: true }).fill(title)
    await dialog.getByRole('button', { name: 'Создать', exact: true }).tap()
    await expect(dialog).toBeHidden()
  }
  await page.getByRole('button', { name: 'Создать шкаф' }).tap()
  await create('Путешествия')
  await page.locator('.place-new').first().tap()
  await create('Север')
  const editor = page.getByRole('textbox', { name: 'Текст редактора' })
  await page.getByRole('button',{name:'Показать панель форматирования'}).tap()
  await expect(page.getByRole('button',{name:'Ещё',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Ещё',exact:true}).tap()
  await expect(page.getByRole('button',{name:'Ссылка',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Скрыть',exact:true}).tap()
  await editor.fill('Первая экспедиция')
  await expect(page.locator('.reader-nav [data-tone=saved]')).toBeVisible()
  await page.reload()

  await expect(page.locator('.shelf-book')).toHaveCSS('touch-action', 'auto')
  await expect(page.locator('.shelf-slot .item-more')).toHaveCount(0)
  const book=page.locator('.shelf-book')
  await book.tap()
  await page.getByRole('button',{name:'Действия страницы'}).tap()
  const deleteBook = page.getByRole('button', { name: 'Удалить книгу…', exact: true })
  await expect(deleteBook).toBeInViewport({ ratio: 1 })
  await deleteBook.tap()
  await page.getByRole('button', { name: 'Переместить книгу в корзину' }).tap()
  await expect(page.locator('.shelf-book')).toHaveCount(0)
  await page.getByRole('button', { name: 'Вернуть', exact: true }).tap()
  await book.tap()
  await expect(editor).toHaveText('Первая экспедиция')
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await page.locator('.manuscript').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Действия страницы' }).tap()
  await page.getByRole('button', { name: 'История версий' }).tap()
  await expect(page.getByRole('button', { name: /Версия 1/ })).toBeVisible()
})

test('единственная панель навигации в Обители на телефоне и планшете',async({page})=>{
  await page.goto('/')
  await expect(page.getByRole('navigation')).toHaveCount(1)
  await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(6)
  await page.getByRole('button',{name:'Приостановить анимацию'}).tap()
  await expect(page.getByRole('button',{name:'Запустить анимацию'})).toBeVisible()
  await expect(page.locator('.stage .world')).toBeVisible()
  for(const width of [320,390,660,661,720,760,768,800,820,900,1024]){
    await page.setViewportSize({width,height:1024})
    const bounds=await page.locator('.dock button').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()))
    expect(bounds).toHaveLength(6)
    expect(bounds.every(b=>b.width>=44&&b.height===44)).toBe(true)
    expect(bounds.every(b=>b.left>=0&&b.right<=width&&b.bottom<=1024)).toBe(true)
    for(const [i,a] of bounds.entries())for(const b of bounds.slice(i+1)){
      expect(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left).toBe(true)
    }
  }
})
