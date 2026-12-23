import {test,expect} from './fixture'
import type {Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {defaults} from '../../src/domain/collection'

const capture=process.env.REALM_CAPTURE_LIBRARY==='1'
async function shot(page:Page,name:string){
  if(!capture)return
  await page.waitForFunction(()=>Array.from(document.querySelectorAll<HTMLElement>('.shelf-slot')).every(el=>['none','matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(el).transform)))
  await mkdir('docs/living-library',{recursive:true})
  await page.screenshot({path:'docs/living-library/'+name+'.png',animations:'disabled'})
}
async function cabinet(page:Page,title:string,material='walnut'){
  await page.getByRole('button',{name:'Создать шкаф',exact:true}).click()
  const dlg=page.getByRole('dialog',{name:'Новый шкаф'})
  await dlg.getByLabel('Название',{exact:true}).fill(title)
  await dlg.getByLabel('Материал').selectOption(material)
  await dlg.getByRole('button',{name:'Создать',exact:true}).click()
  await expect(dlg).toHaveCount(0)
}
test('коллекция, перенос мышью, переплёт, поиск и возвращение к полке',async({page})=>{
  test.setTimeout(120000);page.setDefaultTimeout(8000)
  await page.goto('/');await page.getByRole('navigation').getByRole('button',{name:'Книги'}).click()
  await page.setViewportSize({width:1280,height:800})
  await cabinet(page,'Звёздный атлас','astral');await cabinet(page,'Сад наблюдений')
  const rows=[
    ['Лунные карты','grimoire','tall','#466579','62','0'],['Орбиты','book','large','#80534a','48','0'],
    ['Северный ветер','scroll','pocket','#3e6372','25','0'],['Каталог созвездий','volumes','large','#65557d','76','0'],
    ['Солнечный круг','book','normal','#886542','38','1'],['Небесная механика','book','tall','#355864','51','1'],
    ['Гербарий','grimoire','large','#46654a','57','2'],['Древесные знаки','book','normal','#765048','36','2'],
    ['Полевые заметки','scroll','pocket','#61734e','29','2'],['Течение воды','book','large','#476878','41','3']
  ]
  for(const [title,form,height,binding,w,shelf] of rows){
    await page.locator('.place-new').nth(Number(shelf)).click()
    const dlg=page.getByRole('dialog',{name:'Новая книга'})
    await dlg.getByLabel('Название',{exact:true}).fill(title)
    await dlg.locator('.forms input[value="'+form+'"]').check()
    const chosen=await dlg.getByLabel('Место размещения').inputValue()
    expect(chosen).toBe(await page.locator('.wood-shelf').nth(Number(shelf)).getAttribute('data-before'))
    await dlg.getByRole('tab',{name:'Корешок'}).click()
    await dlg.locator('.heights input[value="'+height+'"]').check();await dlg.getByLabel('Толщина').selectOption('manual')
    await dlg.getByRole('slider',{name:'Ширина',exact:true}).fill(w)
    await dlg.getByRole('tab',{name:'Отделка'}).click()
    await dlg.getByLabel(form==='scroll'?'Лента':'Переплёт',{exact:true}).fill(binding)
    await dlg.getByLabel('Сразу открыть').uncheck()
    await dlg.getByRole('button',{name:'Создать',exact:true}).click();await expect(dlg).toHaveCount(0)
  }
  await expect(page.locator('.shelf-book')).toHaveCount(10)
  await shot(page,'full')
  await page.setViewportSize({width:1040,height:740});await shot(page,'collection')
  if(capture)await page.locator('.bookcase').first().screenshot({path:'docs/living-library/spines.png'})
  const book=page.getByRole('button',{name:'Лунные карты',exact:true})
  await book.click({button:'right'});await page.getByRole('button',{name:'Оформление книги',exact:true}).click()
  await page.getByLabel('Описание').fill('Зарисовки Луны и наблюдения за фазами.')
  await shot(page,'binding');await page.getByRole('button',{name:'Сохранить',exact:true}).click()
  const origin=page.locator('.wood-shelf').filter({has:book})
  const sourceCase=await origin.locator('..').locator('..').getAttribute('data-theme')
  const targetCase=page.locator('.bookcase').filter({hasNot:book}).first()
  const targetTitle=await targetCase.locator('h3').innerText()
  const dest=page.locator('.bookcase').filter({has:page.getByRole('heading',{name:targetTitle,exact:true})}).locator('.shelf-space').first()
  await book.scrollIntoViewIfNeeded()
  if(capture){const a=await book.boundingBox(),b=await dest.boundingBox()
    if(a&&b){await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width-30,b.y+b.height-30,{steps:12});await page.mouse.move(b.x+b.width-29,b.y+b.height-30);await shot(page,'drag');await page.mouse.up()}}
  if(!await dest.getByRole('button',{name:'Лунные карты',exact:true}).count())await book.dragTo(dest)
  await expect(dest.getByRole('button',{name:'Лунные карты',exact:true})).toBeVisible()
  expect(await dest.locator('xpath=ancestor::section[contains(@class,"bookcase")]').getAttribute('data-theme')).not.toBe(sourceCase)
  const shelfBooks=dest.locator('.shelf-book')
  const neighbor=shelfBooks.first()
  if(await neighbor.getAttribute('data-id')!==await book.getAttribute('data-id')){
    await book.dragTo(neighbor,{targetPosition:{x:2,y:20}})
    await expect(shelfBooks.first()).toHaveAccessibleName('Лунные карты')
  }
  await book.click()
  await page.getByRole('button',{name:'Создать первую запись'}).click()
  await page.getByLabel('Название',{exact:true}).fill('Фазы Луны');await page.getByRole('button',{name:'Создать',exact:true}).click()
  const editor=page.getByRole('textbox',{name:'Текст редактора'})
  await editor.fill('На западном краю неба появился тонкий серп. Вечером я отметил его положение относительно Венеры.');await editor.press('End');await editor.press('Enter')
  await page.keyboard.insertText('Следующее наблюдение — после захода солнца.')
  await editor.press('Control+s');await expect(page.getByRole('status').filter({hasText:'Сохранено'})).toBeVisible()
  await shot(page,'reader')
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click();await expect(book).toBeFocused()
  await page.getByLabel('Поиск по библиотеке').fill('Фазы')
  await page.locator('.search-results button').click();await expect(editor).toContainText('Венеры')
  await page.getByRole('button',{name:'Вернуться к шкафу'}).click();await page.setViewportSize({width:590,height:640});await expect(book).toBeVisible()
})
for(const count of [10,100,500]){
  test('открытие коллекции из '+count+' книг',async({page})=>{
    await page.addInitScript(({count,appearance})=>{
      const item=(id:string,title:string,parent:string|null,order:string)=>({id,title,revision:1,etag:id,place:{parent,order,theme:'walnut',appearance}})
      const cases=Array.from({length:Math.ceil(count/24)},(_,i)=>item('c'+i,'Шкаф '+(i+1),null,i.toString().padStart(3,'0')+'8'))
      const shelves=Array.from({length:Math.ceil(count/12)},(_,i)=>item('s'+i,'Полка '+(i+1),'c'+Math.floor(i/2),'8'))
      const books=Array.from({length:count},(_,i)=>item('b'+i,'Синтетическая книга '+(i+1),'s'+Math.floor(i/12),i.toString().padStart(3,'0')+'8'))
      const catalog={cases,shelves,books,pages:[],trash:[],root:'synthetic'}
      const drawn=new MutationObserver(()=>{
        if(document.querySelectorAll('.shelf-book').length===count){
          drawn.disconnect()
          requestAnimationFrame(()=>requestAnimationFrame(()=>performance.mark('collection-painted')))
        }
      })
      drawn.observe(document,{childList:true,subtree:true})
      Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd:string,p:{op:string})=>{
        if(cmd==='plugin:event|listen')return 1
        if(p?.op==='list'){performance.mark('catalog-ready');return catalog}
        return {bound:false,conflicts:[]}
      }}})
    },{count,appearance:{...defaults,thickness:'manual',manualWidth:64}})
    await page.goto('/');await page.getByRole('navigation').getByRole('button',{name:'Книги'}).click()
    await expect(page.locator('.shelf-book')).toHaveCount(count)
    await page.waitForFunction(()=>performance.getEntriesByName('collection-painted').length>0)
    const ms=await page.evaluate(()=>performance.getEntriesByName('collection-painted')[0].startTime-performance.getEntriesByName('catalog-ready').at(-1)!.startTime)
    console.log('COLLECTION_RENDER',count,Math.round(ms),'ms')
    await page.setViewportSize({width:590,height:640})
    await expect(page.locator('.shelf-overflow').first()).toBeVisible()
    const first=page.locator('.shelf-space').first()
    expect(await first.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true)
  })
}

