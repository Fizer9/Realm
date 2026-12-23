import {createDecipheriv, randomBytes} from 'node:crypto'
import type {Page,Route} from '@playwright/test'
import {test,expect} from './fixture'
import {landscape} from './artwork'

const repo='test-owner/library'
const key=randomBytes(32)
const token='test_session_only'
type Row={path:string;type:string;mode:string;sha:string|null}

function repository(){
  let sequence=0
  const oid=()=>(++sequence).toString(16).padStart(40,'0')
  const blobs=new Map<string,Buffer>()
  const files=new Map<string,Row>()
  let head=oid(),root=oid()
  const settings={private:false,writes:0,commits:0,loseReply:false}
  async function route(handler:Route){
    const request=handler.request()
    const path=new URL(request.url()).pathname.replace('/repos/'+repo,'')
    const send=(json:unknown)=>handler.fulfill({json})
    expect(request.headers().authorization).toBe('Bearer '+token)
    if(request.method()==='GET'){
      if(path==='/user')return send({id:7})
      if(!path)return send({private:settings.private,owner:{id:7},full_name:repo,id:12,default_branch:'main'})
      if(path==='/git/ref/heads/main')return send({object:{sha:head}})
      if(path==='/git/commits/'+head)return send({tree:{sha:root}})
      if(path==='/git/trees/'+root)return send({tree:[...files.values()],truncated:false})
      if(path.startsWith('/git/blobs/')){
        const sha=path.split('/').at(-1)!
        return send({sha,encoding:'base64',content:blobs.get(sha)!.toString('base64')})
      }
    }else{
      settings.writes++
      const data=request.postDataJSON()
      const sha=oid()
      if(path==='/git/blobs')blobs.set(sha,Buffer.from(data.content,'base64'))
      else if(path==='/git/trees'){
        expect(data.base_tree).toBe(root)
        for(const row of data.tree as Row[]){
          if(row.sha)files.set(row.path,row)
          else files.delete(row.path)
        }
        root=sha
      }else if(path==='/git/commits')expect(data.parents).toEqual([head])
      else if(path==='/git/refs/heads/main'){
        expect(data.force).toBe(false)
        head=data.sha
        settings.commits++
        if(settings.loseReply){
          settings.loseReply=false
          return handler.fulfill({status:503})
        }
      }else throw Error(path)
      return send({sha})
    }
    throw Error(path)
  }
  function decoded(){
    return [...files.values()].map(row=>{
      expect(row.path).toMatch(/^realms-v1\/sealed\/[0-9a-f]{64}\.bin$/)
      const bytes=blobs.get(row.sha!)!
      expect(bytes.subarray(0,4).toString()).toBe('RMG1')
      const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(4,16))
      cipher.setAAD(Buffer.from('realms-storage-v1/'+row.path))
      cipher.setAuthTag(bytes.subarray(16,32))
      return Buffer.concat([cipher.update(bytes.subarray(32)),cipher.final()]).toString()
    })
  }
  return {route,settings,decoded,files,blobs}
}

async function openLink(page:Page){
  await page.locator('.link-indicator').click()
  const panel=page.locator('.astral-link')
  await panel.getByLabel('Приватный репозиторий').fill(repo)
  await panel.getByLabel('Токен GitHub').fill(token)
  await panel.getByLabel('Ключ Base64').fill(key.toString('base64'))
  return panel
}
async function sync(page:Page){
  const button=page.locator('.astral-link .primary')
  await button.click()
  await expect(button).toBeEnabled({timeout:20000})
  await expect(page.locator('.astral-link [role=alert]')).toHaveCount(0)
}
async function edit(page:Page,body:string){
  await page.locator('.tiptap').fill(body)
  await page.locator('.reader-nav button').first().click()
  await expect(page.locator('.shelf-book')).toBeVisible()
}

test('переход на шифрование, потеря ответа и подключение второго устройства',async({page,context})=>{
  test.setTimeout(120000)
  const remote=repository()
  remote.settings.private=true
  await context.route('https://api.github.com/**',remote.route)
  const phone=await context.newPage()
  await phone.addInitScript(()=>{
    const open=indexedDB.open.bind(indexedDB)
    indexedDB.open=(name,version)=>open(name+'-phone',version)
  })
  await phone.setViewportSize({width:390,height:844})
  for(const device of [page,phone]){
    await device.goto('/')
    await device.locator('[data-space-link=library]').click()
    if(device===page){
      for(const [selector,title] of [['.empty-room .primary','Шкаф'],['.place-new','Книга']]){
        await device.locator(selector).first().click()
        const dialog=device.getByRole('dialog')
        await dialog.getByLabel('Название',{exact:true}).fill(title)
        if(selector==='.place-new'){
          await dialog.getByRole('tab',{name:'Отделка'}).click()
          await dialog.getByRole('radio',{name:'Замша'}).check()
          await dialog.getByRole('radio',{name:'Бронза'}).check()
          await dialog.getByRole('tab',{name:'Обложка'}).click()
          await dialog.locator('input[type=file]').setInputFiles(await landscape(page))
          await dialog.getByLabel('Масштаб',{exact:true}).fill('175')
          await dialog.getByLabel('По вертикали',{exact:true}).fill('25')
          await dialog.getByRole('tab',{name:'Корешок',exact:true}).click()
          await dialog.getByRole('tabpanel').getByLabel('Направление',{exact:true}).selectOption('down')
        }
        await dialog.locator('footer .primary').click()
        await expect(dialog).toBeHidden()
      }
      await edit(page,'Исходный текст')
    }
    const panel=await openLink(device)
    await panel.getByLabel(/Шифровать перед отправкой/).uncheck()
    await panel.getByText('Проверить и подключить').click()
    await sync(device)
    await device.locator('.connection-view > button').click()
    await expect(device.locator('.shelf-book .binding[data-material=suede][data-finish=bronze][data-direction=down]')).toBeVisible()
    await device.locator('.shelf-book').click({button:'right'})
    const cover=device.locator('dialog .book-summary .art-photo img')
    await expect(cover).toHaveCSS('object-position','50% 25%')
    await expect(cover).toHaveCSS('transform','matrix(1.75, 0, 0, 1.75, 0, 0)')
    await device.keyboard.press('Escape')
    await device.locator('.shelf-book').click()
    await edit(device,device===page?'Секретная правка':'С телефона')
  }
  expect(remote.settings.commits).toBe(1)
  expect([...remote.files.keys()].every(p=>p.startsWith('realms-v1/plain/'))).toBe(true)
  const previous=new Set(remote.blobs.keys())
  for(const device of [page,phone]){
    await device.locator('.link-indicator').click()
    const panel=device.locator('.astral-link')
    await panel.getByLabel('Токен GitHub').fill(token)
    await panel.getByText('Включить шифрование',{exact:true}).click()
    const apply=panel.getByText('Зашифровать и синхронизировать')
    const saved=panel.getByLabel(/Ключ сохранён/)
    const input=panel.getByLabel('Ключ Base64')
    if(device===page){
      await panel.getByText('Создать ключ').click()
      await expect(input).toHaveValue(/^[A-Za-z0-9+/]{43}=$/)
      remote.settings.loseReply=true
    }else{
      await input.fill(randomBytes(32).toString('base64'))
      await saved.check()
      const count=remote.settings.writes
      await apply.click()
      await expect(panel.getByRole('alert')).toContainText('Неверный ключ')
      expect(remote.settings.writes).toBe(count)
    }
    await input.fill(key.toString('base64'))
    await expect(apply).toBeDisabled()
    await saved.check()
    await apply.click()
    if(device===page){
      await expect(panel.getByRole('alert')).toContainText('503')
      expect(remote.decoded()).toHaveLength(6)
      expect(remote.decoded().some(file=>file.endsWith('Секретная правка'))).toBe(true)
      expect(remote.settings.commits).toBe(2)
      for(const [id,data] of remote.blobs){
        if(!previous.has(id))expect(data.subarray(0,4).toString()).toBe('RMG1')
      }
      await apply.click()
    }
    await expect(panel.getByRole('status')).toContainText('Шифрование включено')
    await expect(panel.getByLabel(/Шифровать перед отправкой/)).toBeChecked()
    expect(remote.settings.commits).toBe(2)
  }
  const mobile=phone.locator('.astral-link')
  await mobile.getByRole('button',{name:/knowledge\/pages/}).click()
  await expect(mobile.locator('.versions')).toContainText('С телефона')
  await expect(mobile.locator('.versions')).toContainText('Секретная правка')
  await mobile.getByText('Сохранить обе').click()
  await sync(phone)
  await sync(page)
  expect(remote.decoded().some(file=>file.endsWith('С телефона'))).toBe(true)
  expect(remote.settings.commits).toBe(3)
  await page.reload()
  await page.locator('.link-indicator').click()
  await expect(page.getByLabel(/Шифровать перед отправкой/)).toBeChecked()
  await expect(page.getByLabel('Ключ Base64')).toHaveValue('')
  await expect(page.getByLabel('Токен GitHub')).toHaveValue('')
})

test('приватная синхронизация, шифрование и конфликт с другим устройством',async({page,context})=>{
  test.setTimeout(120000)
  const remote=repository()
  await context.route('https://api.github.com/**',remote.route)
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  await page.locator('.empty-room .primary').click()
  const create=async(title:string)=>{
    const dialog=page.getByRole('dialog')
    await dialog.getByLabel('Название',{exact:true}).fill(title)
    await dialog.locator('footer .primary').click()
    await expect(dialog).toBeHidden()
  }
  await create('Шкаф')
  await page.locator('.place-new').first().click()
  await create('Гримуар')
  await edit(page,'Начало')
  const panel=await openLink(page)
  const connect=panel.getByText('Проверить и подключить')
  await connect.click()
  await expect(panel.getByRole('alert')).toContainText('приватный')
  expect(remote.settings.writes).toBe(0)
  remote.settings.private=true
  await connect.click()
  await sync(page)
  expect(remote.decoded()).toHaveLength(6)
  expect(remote.decoded().some(file=>file.endsWith('Начало'))).toBe(true)
  const count=remote.settings.writes
  await sync(page)
  expect(remote.settings.writes).toBe(count)

  // An independent IndexedDB in the same routed test context.
  const phone=await context.newPage()
  await phone.addInitScript(()=>{
    const open=indexedDB.open.bind(indexedDB)
    indexedDB.open=(name,version)=>open(name+'-phone',version)
  })
  await phone.setViewportSize({width:390,height:844})
  await phone.goto('/')
  await phone.locator('[data-space-link=library]').click()
  const mobile=await openLink(phone)
  await mobile.getByLabel('Ключ Base64').fill(randomBytes(32).toString('base64'))
  await mobile.getByText('Проверить и подключить').click()
  await expect(mobile.getByRole('alert')).toContainText('Неверный ключ')
  await mobile.getByLabel('Ключ Base64').fill(key.toString('base64'))
  await mobile.getByText('Проверить и подключить').click()
  await sync(phone)
  expect(remote.settings.writes).toBe(count)

  for(const device of [page,phone]){
    await device.locator('.connection-view > button').click()
    await device.locator('.shelf-book').click()
    await expect(device.locator('.tiptap')).toHaveText('Начало')
    await edit(device,device===page?'Изменение на ПК':'С телефона')
    await openLink(device)
    await sync(device)
  }
  await mobile.getByRole('button',{name:/knowledge\/pages/}).click()
  await expect(mobile.locator('.versions')).toContainText('С телефона')
  await expect(mobile.locator('.versions')).toContainText('Изменение на ПК')
  await mobile.getByText('Сохранить обе').click()
  await sync(phone)
  expect(remote.decoded().some(file=>file.endsWith('С телефона'))).toBe(true)
  expect(remote.decoded().some(file=>file.endsWith('Изменение на ПК'))).toBe(true)
  await panel.getByLabel(/Автосинхронизация/).check()
  await sync(page)
  await page.locator('.connection-view > button').click()
  await page.locator('.shelf-book').click()
  await page.getByRole('button',{name:'Содержание'}).click()
  await expect(page.locator('.book-toc button').filter({hasText:'Гримуар'})).toHaveCount(2)
  await page.locator('.tiptap').fill('Автосинхронизация')
  await expect.poll(()=>remote.decoded().some(file=>file.endsWith('Автосинхронизация')),{timeout:25000}).toBe(true)
  await page.reload()
  await page.locator('.link-indicator').click()
  await expect(panel.getByLabel('Приватный репозиторий')).toHaveValue(repo)
  await expect(panel.getByLabel('Токен GitHub')).toHaveValue('')
  await expect(panel.getByLabel('Ключ Base64')).toHaveValue('')
})
