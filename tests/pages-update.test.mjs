// Run after npm run build:pages with node --test tests/pages-update.test.mjs
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { chromium, expect } from '@playwright/test'

test('Pages updates preserve edits, offline access and other tabs', {timeout:60000}, async t => {
  const worker = await readFile('dist-pages/sw.js','utf8')
  const html = await readFile('dist-pages/index.html','utf8')
  const version = /const version = '([^']+)'/.exec(worker)[1]
  const assets = JSON.parse(/^const assets = (.+)$/m.exec(worker)[1])
  // Serve consecutive releases using the real worker, changing only their identifiers.
  let release = 'initial'
  const server = createServer(async (req,res)=>{
    const path = req.url === '/Realm/' ? './index.html' : req.url.replace(/^\/Realm\//,'./')
    res.setHeader('Cache-Control','no-store')
    if (path === './sw.js') {
      res.setHeader('Content-Type','application/javascript')
      return res.end(worker.replace(version,release))
    }
    if (path === './index.html') {
      res.setHeader('Content-Type','text/html')
      return res.end(html.replace(version,release === 'partial' ? 'initial' : release))
    }
    if (!assets.includes(path)) return res.writeHead(404).end()
    if (path.endsWith('.js')) res.setHeader('Content-Type','application/javascript')
    if (path.endsWith('.css')) res.setHeader('Content-Type','text/css')
    res.end(await readFile('dist-pages/'+path))
  })
  server.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const root = `http://127.0.0.1:${server.address().port}/Realm/`
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE})
  t.after(()=>browser.close())
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const notice = page.locator('.update-notice')
  const build = page.locator('meta[name="realm-version"]')
  await page.goto(root)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await expect(notice).toHaveCount(0)
  await page.locator('[data-space-link=library]').tap()
  async function create(name){
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Название',{exact:true}).fill(name)
    await dialog.locator('footer .primary').tap()
    await expect(dialog).toBeHidden()
  }
  await page.locator('.empty-room .primary').tap()
  await create('Стеллаж')
  await page.locator('.collection-tools .primary').tap()
  await create('Книга')
  await page.locator('.tiptap').fill('Текст')
  const other = await context.newPage()
  await other.goto(root)
  await expect(other.locator('.app')).toBeVisible()

  // A mismatched HTML file must not displace a complete offline release.
  release = 'partial'
  await page.evaluate(async()=>{
    const registration = await navigator.serviceWorker.ready
    const finished = new Promise(resolve=>{
      registration.addEventListener('updatefound',()=>{
        const worker = registration.installing
        worker.addEventListener('statechange',()=>{
          if (['redundant','installed'].includes(worker.state)) resolve()
        })
      },{once:true})
    })
    await registration.update()
    await finished
  })
  await expect(notice).toHaveCount(0)
  expect(await page.evaluate(()=>caches.keys())).toEqual(['realm:'+root+':initial'])

  release = 'next'
  await page.evaluate(()=>window.dispatchEvent(new Event('online')))
  await expect(notice).toBeVisible({timeout:15000})
  await other.getByRole('button',{name:'Позже'}).tap()
  await expect(other.locator('.update-notice')).toHaveCount(0)
  await expect(build).toHaveAttribute('content','initial')
  await expect(page.locator('.tiptap')).toHaveText('Текст')
  await context.setOffline(true)
  await page.locator('.tiptap').fill('Изменено перед обновлением')
  await page.getByRole('button',{name:'Обновить сейчас'}).tap()
  await expect(build).toHaveAttribute('content','next')
  await expect(notice).toHaveCount(0)
  await page.locator('.shelf-book').tap()
  await expect(page.locator('.tiptap')).toHaveText('Изменено перед обновлением')
  await expect(other.locator('meta[name="realm-version"]')).toHaveAttribute('content','initial')
  await other.locator('[data-space-link=library]').tap()
  await expect(other.locator('.shelf-book')).toBeVisible()
})
