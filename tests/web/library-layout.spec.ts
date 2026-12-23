import {test,expect} from './fixture'
import type {Page} from '@playwright/test'
import type {Catalog} from '../../src/domain/catalog'
import {defaults,growth,width,type Item,type Place} from '../../src/domain/collection'

const item=(id:string,title:string,parent:string|null,order:string,place:Partial<Place>={}):Item=>({
  id,title,revision:1,etag:id,place:{parent,order,...place},
})
const appearance={...defaults,thickness:'manual' as const}
const catalog:Catalog={
  root:'test',trash:[],
  cases:[
    item('c1','Кабинет натуралиста',null,'5',{size:'compact',theme:'walnut'}),
    item('c2','Небесная обсерватория',null,'8',{size:'regular',theme:'astral'}),
    item('c3','Архив исследований',null,'b',{size:'large',theme:'ebony'}),
    item('c4','Кабинет трав',null,'d',{size:'compact',theme:'birch'}),
  ],
  shelves:[
    item('s11','Полевые записки','c1','5'),item('s12','','c1','8'),
    ...['Карты неба','Инструменты',''].map((title,i)=>item(`s2${i}`,title,'c2','abc'[i])),
    item('s31','Хроники экспедиций','c3','5'),item('s41','','c4','5'),
  ],
  books:[
    item('wide','Дневник северной экспедиции к леднику','s11','4',{appearance:{...appearance,manualWidth:60}}),
    item('narrow','Узкий корешок с длинным названием','s11','8',{appearance:{...appearance,manualWidth:22}}),
    ...Array.from({length:14},(_,i)=>item(`b3${i}`,`Экспедиция ${i+1}`,'s31',(i+2).toString(16),{
      appearance:{...appearance,manualWidth:46,height:(['pocket','normal','large','tall'] as const)[i%4]},
    })),
  ],
  pages:[{id:'p1',grimoireId:'wide',title:'Длинная страница экспедиции',revision:1,updatedAt:'2026-01-01',words:4}],
}

async function openGallery(page:Page,data:Catalog=catalog){
  await page.addInitScript(data=>{
    Object.assign(window,{__TAURI_INTERNALS__:{metadata:{currentWindow:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd:string,p:{op:string})=>{
      if(cmd==='plugin:event|listen')return 1
      if(p?.op==='list')return structuredClone(data)
      if(p?.op==='open')return {meta:data.pages[0],body:'Заметки о северном леднике.',etag:'p1',words:4}
      return {bound:false,conflicts:[]}
    }}})
  },data)
  await page.goto('/')
  await page.locator('[data-space-link=library]').click()
  await expect(page.locator('.bookcase')).toHaveCount(catalog.cases.length)
}

test('место на полке совпадает с шириной каждого корешка, включая тома',async({page})=>{
  const sample=structuredClone(catalog)
  const widths=Array.from({length:growth.max-growth.min+1},(_,i)=>growth.min+i)
  sample.books=widths.map((manualWidth,i)=>item('b'+i,'Книга '+i,'s11',String(i+100),{
    appearance:{...appearance,manualWidth},
  }))
  sample.books.push(item('atlas','Атлас','s11','200',{appearance:{...defaults,form:'volumes'}}),
    item('one','Первый','atlas','1',{volumeNumber:1,appearance:{...defaults,form:'volume'}}),
    item('two','Второй','atlas','2',{volumeNumber:2,appearance:{...appearance,form:'volume',manualWidth:31}}),
    item('last','Конец','s11','300',{appearance:defaults}))
  sample.pages[0].grimoireId='one'
  sample.pages[0].words=12345
  await openGallery(page,sample)
  for(const viewport of [1280,390]){
    await page.setViewportSize({width:viewport,height:760})
    const sizes=await page.locator('.shelf-book').evaluateAll(buttons=>buttons.map(button=>{
      const slot=button.parentElement!.getBoundingClientRect(),box=button.getBoundingClientRect()
      const spines=Array.from(button.children,el=>el.getBoundingClientRect())
      return {width:box.width,x:box.x,end:box.right,slot:slot.width,
        aligned:spines.every((s,i)=>s.left===(i?spines[i-1].right:box.left))&&spines.at(-1)!.right===box.right}
    }))
    expect(sizes.map(b=>b.width).slice(0,widths.length)).toEqual(widths)
    expect(sizes.at(-2)!.width).toBeCloseTo(width(defaults,12345)+31,1)
    expect(sizes.at(-1)!.width).toBe(growth.min)
    expect(sizes.every((b,i)=>b.aligned&&b.width===b.slot&&(!i||b.x===sizes[i-1].end))).toBe(true)
  }
})

test('подсказка и меню показывают один переплёт, описание и число записей',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:720,height:540})
  const sample=structuredClone(catalog),book=sample.books[0]
  const description='Полевые наблюдения, зарисовки и карты полярной экспедиции.'
  Object.assign(book.place.appearance!,{description,binding:'#68333a',style:'filigree'})
  await openGallery(page,sample)
  const spine=page.locator('[data-id=wide]'),card=page.locator('.spine-card')
  await spine.hover()
  await expect(card.locator('strong')).toHaveText(book.title)
  await expect(card.locator('p')).toHaveText(description)
  await expect(card.locator('small')).toHaveText('Записей: 1 · Слов: 4')
  const cover='.binding.cover.grimoire.filigree'
  await expect(card.locator(cover)).toHaveCSS('--leather','#68333a')
  await expect(spine.locator('.binding')).toHaveCSS('translate','none')
  await expect(card).toHaveCSS('animation-name','none')
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await page.mouse.move(2,2)
  await page.getByRole('button',{name:'Действия: Кабинет натуралиста'}).focus()
  await page.keyboard.press('Tab')
  await expect(spine).toBeFocused()
  await expect(spine).toHaveCSS('outline-style','solid')
  await expect(card).toBeVisible()
  for(const width of [720,390]){
    await page.setViewportSize({width,height:540})
    await expect.poll(()=>card.evaluate(el=>{
      const b=el.getBoundingClientRect()
      return b.x>=7&&b.right<=innerWidth-7&&b.y>=7&&b.bottom<=innerHeight-7&&el.scrollHeight<=el.clientHeight
    })).toBe(true)
    if(process.env.REALM_CAPTURE_DISCOVERY&&width===720)await page.screenshot({path:'.tools/library-card.png'})
  }
  await spine.press('Shift+F10')
  const menu=page.getByRole('dialog',{name:book.title})
  await expect(menu.locator(cover)).toHaveCSS('--leather','#68333a')
  await expect(menu.locator('p')).toHaveText(description)
  await expect(menu.locator('small')).toHaveText('Записей: 1 · Слов: 4')
  await expect(menu.getByRole('button',{name:'Открыть'})).toBeFocused()
  await expect(menu.getByRole('button',{name:'Удалить книгу…'})).toBeInViewport()
  if(process.env.REALM_CAPTURE_DISCOVERY)await page.screenshot({path:'.tools/library-menu.png'})
})

test('поиск отличает одноимённые тома и записи без помощи цвета',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  const sample=structuredClone(catalog)
  sample.books.push(item('atlas','Путевые заметки','s20','4',{appearance:{...appearance,form:'volumes'}}),
    item('vol','Экспедиция','atlas','5',{appearance:{...appearance,form:'volume'},volumeNumber:2}),
    item('other','Экспедиция','s41','7',{appearance}))
  sample.pages.push({...sample.pages[0],id:'b',grimoireId:'vol',title:'Экспедиция в Арктику',words:39})
  await openGallery(page,sample)
  const set=page.locator('[data-id=atlas]')
  await set.hover()
  await expect(page.locator('.spine-card')).toContainText('Томов: 1')
  await expect(page.locator('.spine-card')).toContainText('Страниц: 1 · Слов: 39')
  await page.mouse.move(0,0)
  const search=page.getByLabel('Поиск по библиотеке')
  await search.fill('экспедиция')
  const results=page.locator('.search-results'),rows=results.locator('button[data-result]')
  await expect(rows).toHaveCount(17)
  await search.press('ArrowDown')
  await expect(rows.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(rows.last()).toBeFocused()
  await expect(rows.last()).toContainText('Кабинет трав / Полка 1')
  await page.keyboard.press('ArrowUp')
  const entry=rows.nth(15),volume=rows.nth(14)
  await expect(entry).toBeFocused()
  await expect(entry.locator('mark')).toHaveText('Экспедиция')
  await expect(entry.locator('.result-kind')).toHaveText('Страница')
  await expect(volume.locator('.result-kind')).toHaveText('Том 2')
  await expect(volume.locator('.cover.series')).toBeVisible()
  await expect(volume).toContainText('Небесная обсерватория / Карты неба / Путевые заметки')
  expect(await results.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().right<=innerWidth)).toBe(true)
  if(process.env.REALM_CAPTURE_DISCOVERY)await page.screenshot({path:'.tools/library-search.png',animations:'disabled'})
  await page.keyboard.press('Home')
  await expect(rows.first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(search).toBeFocused()
})

test('поиск и значки в одном ряду, создание шкафа под последним рядом',async({page})=>{
  await openGallery(page)
  const tools=page.getByRole('navigation',{name:'Управление библиотекой'})
  await expect(tools.getByRole('button',{name:'Астральная связь'})).toHaveText('')
  await expect(tools.getByRole('button',{name:'Корзина',exact:true})).toHaveText('')
  await expect(tools.getByRole('button')).toHaveCount(2)
  const gallery=page.locator('.case-gallery')
  const add=gallery.getByRole('button',{name:'Создать шкаф'})
  for(const width of [320,390,660,661,1280]){
    await page.setViewportSize({width,height:720})
    const boxes=await tools.locator(':scope > *').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()))
    expect(boxes).toHaveLength(3)
    expect(boxes.every(b=>b.left>=0&&b.right<=width&&Math.abs(b.y+b.height/2-boxes[0].y-boxes[0].height/2)<1)).toBe(true)
    await gallery.evaluate(el=>el.scrollTop=el.scrollHeight)
    await expect(add).toBeInViewport({ratio:1})
    const button=(await add.boundingBox())!,last=(await gallery.locator('.bookcase').last().boundingBox())!
    expect(button.y).toBeGreaterThan(last.y+last.height)
    expect(button.width).toBeGreaterThanOrEqual(width<=660?44:40)
  }
})

test('шкафы помещаются в галерее во время перестроения рядов',async({page})=>{
  await page.setViewportSize({width:1600,height:900})
  await openGallery(page)
  const gallery=page.locator('.case-gallery')
  const geometry=()=>gallery.evaluate(wall=>{
    const rect=wall.getBoundingClientRect(),style=getComputedStyle(wall)
    const left=rect.left+parseFloat(style.paddingLeft),right=rect.left+wall.clientWidth-parseFloat(style.paddingRight)
    const rows=new Map<number,DOMRect[]>()
    for(const cabinet of wall.querySelectorAll('.bookcase')){
      const box=cabinet.getBoundingClientRect(),baseline=Math.round(box.bottom)
      rows.set(baseline,[...(rows.get(baseline)??[]),box])
    }
    return [...rows.values()].map(row=>({
      count:row.length,
      left:Math.round(row[0].left-left),
      right:Math.round(right-row.at(-1)!.right),
    }))
  })
  await expect.poll(async()=>{
    const [first,last]=await geometry()
    return {first:first.count,left:first.left,last:last?.count,centered:last?.left===last?.right&&last?.left>120}
  }).toEqual({first:3,left:0,last:1,centered:true})

  // Arm the sampler before changing the viewport. ResizeObserver runs after
  // animation-frame callbacks, so a measurement after setViewportSize can miss the first frame.
  const transition=await gallery.evaluateHandle(wall=>{
    const frames:{clientWidth:number;scrollWidth:number}[]=[]
    const settled=new Promise<void>(resolve=>{
      let stable=0
      const sample=()=>{
        if(innerWidth===1280){
          const {clientWidth,scrollWidth}=wall
          const previous=frames.at(-1)
          frames.push({clientWidth,scrollWidth})
          stable=previous?.clientWidth===clientWidth&&previous.scrollWidth===scrollWidth?stable+1:0
          if(stable===2){resolve();return}
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    return {frames,settled}
  })
  await page.setViewportSize({width:1280,height:720})
  const frames=await transition.evaluate(async({frames,settled})=>{await settled;return frames})
  const rows=await geometry()
  expect(rows.map(row=>row.count)).toEqual([2,2])
  expect(rows.every(row=>Math.abs(row.left)<=1&&row.right>=-1)).toBe(true)
  expect(frames.at(-1)!.scrollWidth).toBe(frames.at(-1)!.clientWidth)
  expect(frames.filter(frame=>frame.scrollWidth>frame.clientWidth)).toEqual([])
})

test('после прокрутки и изменения окна каждый ряд шкафов стоит на своём полу',async({page})=>{
  await openGallery(page)
  const gallery=page.locator('.case-gallery')
  for(const [width,height] of [[1920,1080],[1600,900],[1280,720],[1093,614],[720,540],[1920,1080]]){
    await page.setViewportSize({width,height})
    await gallery.evaluate(wall=>{wall.scrollTop=wall.scrollHeight})
    await expect.poll(()=>gallery.evaluate(wall=>{
      const feet=Array.from(wall.querySelectorAll('.case-foot'),foot=>foot.getBoundingClientRect().bottom)
      const floors=Array.from(wall.querySelectorAll('.gallery-bay:not([hidden])'),bay=>{
        const edge=bay.getBoundingClientRect().bottom
        return {start:edge-parseFloat(getComputedStyle(bay).getPropertyValue('--floor')),edge}
      })
      const grounded=feet.every(y=>floors.some(floor=>floor.start<y&&y<floor.edge))
      const occupied=floors.every(floor=>feet.some(y=>floor.start<y&&y<floor.edge))
      return grounded&&occupied&&wall.clientWidth===wall.scrollWidth
    })).toBe(true)
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  const spine=page.locator('.shelf-book').first()
  await spine.hover()
  await expect(spine.locator('.binding')).toHaveCSS('translate','none')
  const menu=page.locator('.shelf-board .item-more').first()
  await page.mouse.move(0,0)
  await menu.focus()
  await expect(menu).toHaveCSS('opacity','1')
})

test('прокрутка узкой галереи и выдвижное содержание',async({page})=>{
  await page.setViewportSize({width:720,height:540})
  await openGallery(page)
  const gallery=page.locator('.case-gallery')
  await expect(page.getByRole('navigation',{name:'Шкафы'})).toHaveCount(0)
  const wide=page.getByRole('button',{name:catalog.books[0].title,exact:true})
  const narrow=page.getByRole('button',{name:catalog.books[1].title,exact:true})
  await expect(page.getByRole('heading',{name:'Великая библиотека'})).toHaveAttribute('tabindex','-1')
  await expect(page.locator('.collection-tools')).toHaveCSS('height','48px')
  expect(await gallery.evaluate(wall=>{
    const cabinets=Array.from(wall.querySelectorAll('.bookcase'))
    return {fits:wall.scrollWidth===wall.clientWidth,rows:new Set(cabinets.map(c=>c.getBoundingClientRect().bottom)).size}
  })).toEqual({fits:true,rows:4})
  await gallery.evaluate(wall=>{wall.scrollTop=wall.scrollHeight})
  await expect(gallery.locator('.bookcase').last()).toBeInViewport()
  await gallery.evaluate(wall=>{wall.scrollTop=0})
  await expect(gallery.locator('.bookcase').first()).toBeInViewport()
  await expect(gallery.locator('.bookcase').first().locator('.carving')).toBeHidden()
  const wideTitle=wide.locator('.spine-title')
  await expect(wideTitle).toHaveCSS('white-space','normal')
  expect(await wideTitle.evaluate(title=>{
    const text=document.createRange();text.selectNodeContents(title)
    const box=title.getBoundingClientRect()
    return new Set(Array.from(text.getClientRects()).filter(part=>part.left>=box.left-1&&part.right<=box.right+1).map(part=>Math.round(part.left))).size
  })).toBeGreaterThanOrEqual(2)
  await expect(narrow.locator('.spine-title')).toHaveCSS('white-space','nowrap')
  await expect(narrow.locator('.spine-title')).toHaveCSS('text-overflow','ellipsis')

  await wide.click()
  const reader=page.locator('.reader'),toc=reader.getByRole('button',{name:'Содержание'})
  const contents=reader.getByRole('complementary',{name:'Содержание'})
  await expect(toc).toHaveAttribute('aria-pressed','false')
  await toc.click()
  await expect(toc).toHaveAttribute('aria-pressed','true')
  await expect(contents).toHaveCSS('position','absolute')
  expect(await contents.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(contents).toHaveCount(0)
  await expect(toc).toBeFocused()
  await expect(reader).toBeVisible()
  await toc.click()
  await reader.getByLabel('Название записи').click()
  await expect(contents).toHaveCount(0)

  for(const [width,height] of [[720,540],[1093,614],[1280,720],[1920,1080]]){
    await page.setViewportSize({width,height})
    expect(await reader.locator('.sheet').evaluate(sheet=>{
      const box=sheet.getBoundingClientRect(),desk=sheet.parentElement!.getBoundingClientRect()
      return box.width<=860&&Math.abs((box.left-desk.left)-(desk.right-box.right))<=9&&(innerWidth>900||desk.width-box.width<=12)
    })).toBe(true)
    expect(await reader.locator('.reader-nav').evaluate(nav=>{
      const buttons=Array.from(nav.querySelectorAll('button'),button=>button.getBoundingClientRect())
      return new Set(buttons.map(box=>Math.round(box.top))).size===1&&buttons.every(box=>box.right<=innerWidth)
    })).toBe(true)
  }
})

test('фокус меню шкафа и клавиши навигации по полке',async({page})=>{
  await page.setViewportSize({width:720,height:540})
  await openGallery(page)
  const trigger=page.getByRole('button',{name:'Действия: Кабинет натуралиста'})
  const dialog=page.getByRole('dialog')
  const wide=page.getByRole('button',{name:catalog.books[0].title,exact:true})
  const narrow=page.getByRole('button',{name:catalog.books[1].title,exact:true})

  await trigger.click()
  const first=dialog.getByRole('button',{name:'Добавить полку'})
  await expect(first).toBeFocused()
  const menuBox=(await dialog.boundingBox())!,triggerBox=(await trigger.boundingBox())!
  expect(menuBox.x).toBeGreaterThanOrEqual(0)
  expect(menuBox.x+menuBox.width).toBeLessThanOrEqual(720)
  expect(Math.min(Math.abs(triggerBox.x-menuBox.x),Math.abs(triggerBox.x-menuBox.x-menuBox.width))).toBeLessThanOrEqual(8)
  await page.keyboard.press('ArrowDown')
  await expect(dialog.getByRole('button',{name:'Название и оформление'})).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(first).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(dialog.getByRole('button',{name:'Удалить'})).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()

  await wide.click({button:'right'})
  await expect(dialog.getByRole('button',{name:'Открыть'})).toBeFocused()
  await page.mouse.click(3,3)
  await expect(dialog).toHaveCount(0)
  await expect(wide).toBeFocused()
  await wide.click({button:'right'})
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveAccessibleName('Оформление книги')
  await page.keyboard.press('Escape')

  const shelf=page.getByRole('region',{name:'Полевые записки'})
  const snapshot=await shelf.ariaSnapshot()
  expect(snapshot).toMatch(/heading "Полевые записки"[\s\S]*button "Дневник/)
  await expect(wide).toHaveAccessibleDescription(/Гримуар.*Записей: 1.*Слов: 4/)
  await trigger.focus()
  await page.keyboard.press('Tab')
  await expect(wide).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(narrow).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(narrow).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(wide).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Название записи')).toHaveValue(catalog.pages[0].title)
})
