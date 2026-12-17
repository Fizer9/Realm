import { expect, test } from './fixture'

test('четыре помещения, фокус, размеры и черновики', async ({ page }) => {
  await page.goto('/')
  const stage = page.getByRole('region', { name: 'Центральный зал' })
  for (const [key, name] of Object.entries({ library: 'Великая библиотека', observatory: 'Астральная обсерватория', forge: 'Кузница созидания', mastery: 'Чертог мастерства' })) {
    const trigger = stage.locator('[data-destination="' + key + '"]')
    await trigger.click()
    const dialog = page.getByRole('region', { name, exact:true })
    await expect(dialog).toBeVisible()
    if (key === 'forge') await dialog.getByRole('textbox').fill('Проверить интеграцию')
    if (key === 'observatory') {
      await dialog.getByRole('button', { name: 'Практика' }).click()
      await expect(dialog.getByText('Результат, который можно воспроизвести.')).toBeVisible()
    }
    for (const width of [760,1280]) {
      await page.setViewportSize({width,height:730})
      expect((await dialog.boundingBox())!.width).toBe(width)
    }
    await expect(stage).toBeHidden()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    // The library keeps Escape for its own objects: the Hall takes a second press (docs/library-ux-plan.md, 1.2).
    if (key === 'library') {
      await page.keyboard.press('Escape')
      await expect(dialog).toBeVisible()
      await expect(page.getByRole('status').filter({ hasText: 'Ещё раз Esc' })).toBeVisible()
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
  }
  await page.getByRole('navigation').getByText('Кузница').click()
  await expect(page.getByRole('textbox')).toHaveValue('Проверить интеграцию')
})

test('редактирование кириллицы, оформление и история', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByText('Библиотека').click()
  await page.getByRole('button',{name:'Создать шкаф',exact:true}).click()
  await page.getByLabel('Название',{exact:true}).fill('Познание')
  await page.getByRole('button',{name:'Создать',exact:true}).click()
  await page.getByRole('button',{name:'＋ Запись'}).click()
  await page.getByLabel('Название',{exact:true}).fill('Практика')
  await page.getByRole('button',{name:'Создать',exact:true}).click()
  const editor = page.getByRole('textbox', { name: 'Страница гримуара' })
  await editor.fill('Звёздная запись')
  await editor.press('Control+a')
  for (const name of ['Жирный','Курсив','Подчёркивание','Цветовое выделение','Заголовок']) {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await expect(editor.locator('h2 strong')).toContainText('Звёздная запись')
  await expect(editor.locator('em')).toHaveCount(1)
  await expect(editor.locator('u')).toHaveCount(1)
  await expect(editor.locator('mark')).toHaveCount(1)
  await page.getByRole('button', { name: 'Ссылка', exact: true }).click()
  await page.getByLabel('Адрес ссылки').fill('https://example.org/')
  await page.getByRole('button', { name: 'Применить' }).click()
  await expect(editor.locator('a')).toHaveAttribute('href','https://example.org/')
  await page.getByRole('button', { name: 'Отменить', exact: true }).click()
  await expect(editor.locator('a')).toHaveCount(0)
  await page.getByRole('button', { name: 'Повторить', exact: true }).click()
  await expect(editor.locator('a')).toHaveCount(1)
  await page.getByRole('button', { name: 'Маркированный список' }).click()
  await expect(editor.locator('ul li')).toHaveCount(1)
  await page.getByRole('button', { name: 'Нумерованный список' }).click()
  await expect(editor.locator('ol li')).toHaveCount(1)
  await page.getByRole('button',{name:'Обитель',exact:true}).click()
  await page.getByRole('navigation').getByText('Библиотека').click()
  await expect(editor).toContainText('Звёздная запись')
})

test('работа без WebGL и доступ к спутнику из браузера', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function(this: HTMLCanvasElement, id: string, ...args: unknown[]) {
        return id.includes('webgl') ? null : Reflect.apply(get, this, [id, ...args])
      },
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Диагностика' }).click()
  await expect(page.locator('.diagnostics')).toContainText('SVG')
  for (const n of ['0','50','100']) await page.getByLabel('Интенсивность эффектов').selectOption(n)
  await page.setViewportSize({ width: 760, height: 560 })
  await page.getByRole('navigation').getByText('Спутник').click()
  await expect(page.getByRole('button',{name:'Открыть поверх окон'})).toHaveCount(0)
  await expect(page.locator('.companion-space')).toContainText('для Windows')
  await page.locator('[data-space-link=hall]').click()
  await page.locator('.hall-settings').click()
  await page.getByRole('button', { name: 'Диагностика' }).click()
  await expect(page.locator('.diagnostics')).toHaveCount(0)
})
