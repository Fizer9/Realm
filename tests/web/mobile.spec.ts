import { test, expect } from './fixture'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('сенсорное меню и сохранение библиотеки после перезагрузки', async ({ page }) => {
  await page.goto('/')
  const destinations = page.locator('.dock button')
  await expect(destinations).toHaveCount(6)
  for (const button of await destinations.all()) {
    const box = (await button.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  }
  await page.locator('[data-destination=library]').tap()
  const create = async (title: string) => {
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Название', { exact: true }).fill(title)
    await dialog.getByRole('button', { name: 'Создать', exact: true }).tap()
    await expect(dialog).toBeHidden()
  }
  await page.getByRole('button', { name: 'Создать шкаф' }).tap()
  await create('Путешествия')
  await page.getByRole('button', { name: '＋ Запись' }).tap()
  await create('Север')
  const editor = page.getByRole('textbox', { name: 'Страница гримуара' })
  await expect(page.getByRole('button',{name:'Ещё',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Ещё',exact:true}).tap()
  await expect(page.getByRole('button',{name:'Ссылка',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Скрыть',exact:true}).tap()
  await editor.fill('Первая экспедиция')
  await expect(page.locator('.reader-nav [data-tone=saved]')).toBeVisible()
  await page.reload()

  await expect(page.locator('.shelf-book')).toHaveCSS('touch-action', 'auto')
  await page.getByRole('button', { name: 'Действия: Север' }).tap()
  const deleteBook = page.getByRole('button', { name: 'Удалить книгу…', exact: true })
  await expect(deleteBook).toBeInViewport({ ratio: 1 })
  await deleteBook.tap()
  await page.getByRole('button', { name: 'Переместить книгу в корзину' }).tap()
  await expect(page.locator('.shelf-book')).toHaveCount(0)
  await page.getByRole('button', { name: 'Вернуть', exact: true }).tap()
  await page.getByRole('button', { name: 'Действия: Север' }).tap()
  await page.getByRole('button', { name: 'Открыть', exact: true }).tap()
  await expect(editor).toHaveText('Первая экспедиция')
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await page.locator('.manuscript').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Действия страницы' }).tap()
  await page.getByRole('button', { name: 'История версий' }).tap()
  await expect(page.getByRole('button', { name: /Версия 1/ })).toBeVisible()
})

test('планшетный зал и компактные инструменты редактора',async({page})=>{
  await page.goto('/')
  await expect(page.locator('.hotspot')).toHaveCount(5)
  for(const width of [660,661,720,760,768,800,820,900,1024]){
    await page.setViewportSize({width,height:1024})
    const bounds=await page.locator('.hotspot').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()))
    expect(bounds).toHaveLength(5)
    for(const [i,a] of bounds.entries())for(const b of bounds.slice(i+1)){
      expect(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left).toBe(true)
    }
  }
})
