(async()=>{
  const api=(op,args={})=>window.__TAURI_INTERNALS__.invoke('library',{op,args})
  const info=await api('status')
  if(!/local\.realm\.archmage\.storage-smoke[\\/][a-f0-9-]{36}[\\/]/.test(info.root))return
  const delay=ms=>new Promise(r=>setTimeout(r,ms))
  const visible=selector=>Array.from(document.querySelectorAll(selector)).filter(e=>e.getClientRects().length)
  const wait=async(fn,label)=>{for(let i=0;i<160;i++){const v=fn();if(v)return v;await delay(80)}throw Error(label+' '+(document.querySelector('[role=alert]')?.textContent??''))}
  const button=async name=>(await wait(()=>visible('button').find(b=>b.getAttribute('aria-label')===name||b.innerText.trim()===name),name)).click()
  const shot=async name=>{await delay(450);console.warn('REALM_NATIVE_SCREEN '+name);await delay(1300)}
  try{
    const existing=await api('list')
    if(existing.cases.length){
      const cabinet=existing.cases.find(c=>c.title==='Кабинет натуралиста')
      const shelf=existing.shelves.find(s=>s.place.parent===cabinet.id&&s.title==='Полевые записи')
      if(!existing.shelves.some(s=>s.place.parent===cabinet.id&&s.title===''))throw Error('Безымянная полка после перезапуска')
      const group=existing.books.find(b=>b.title==='Атлас звёздного неба')
      const appearance=existing.books.find(b=>b.title==='Лесные воды')?.place.appearance
      if(appearance?.layout!=='illustrated'||appearance.artwork?.zoom!==160)throw Error('Иллюстрация после перезапуска')
      if(cabinet.place.size!=='large'||group.place.parent!==shelf.id)throw Error('Размер или положение после перезапуска')
      const volumes=existing.books.filter(b=>b.place.parent===group.id).sort((a,b)=>a.place.order.localeCompare(b.place.order))
      if(volumes.map(v=>v.place.volumeNumber).join()!=='1,2,3')throw Error('Порядок томов после перезапуска')
      ;(await wait(()=>visible('[data-space-link=library]')[0],'зал')).click()
      await wait(()=>visible('.shelf-book .binding[data-material=cloth][data-finish=copper]')[0],'отделка после перезапуска')
      await button(group.title);await wait(()=>visible('.volume-cover')[1],'список томов');visible('.volume-cover')[1].click()
      await wait(()=>visible('.manuscript')[0]?.textContent.includes('двойную звезду'),'текст после перезапуска')
      console.warn('REALM_SCREEN_DONE');return
    }
    const item=(kind,title,place)=>api('furniture',{kind,title,place})
    const cases=[],shelves=[]
    for(const [i,[title,size,theme,names]] of [
      ['Кабинет натуралиста','compact','walnut',['Полевые записи','Гербарий']],
      ['Небесная обсерватория','regular','astral',['Карты неба','Инструменты','Экспедиции']],
      ['Архив исследований','large','ebony',['Астрономия']]
    ].entries()){
      const c=await item('case',title,{size,theme,parent:null,order:['3','8','c'][i]});cases.push(c)
      for(const [j,name] of names.entries())shelves.push(await item('shelf',name,{parent:c.id,order:['3','8','c'][j]}))
    }
    const appearance={form:'book',height:'large',thickness:'manual',manualWidth:42,binding:'#536c62',trim:'#d8bc88',style:'bands',symbol:'✧',element:'astral',description:''}
    const rows=[
      ['Лесные воды',0,'grimoire','#426953'],['Камень и мох',0,'book','#83634c'],['Первая оттепель',0,'scroll','#677c6b'],
      ['Листья клёна',1,'book','#786443'],['Папоротники',1,'grimoire','#526948'],
      ['Атлас звёздного неба',2,'volumes','#51476a'],['Лунные карты',2,'grimoire','#426785'],
      ['Астролябия',3,'book','#855e42'],['Меридиан',4,'scroll','#677286'],['Календарь наблюдений',5,'book','#485e70']]
    for(const [i,[title,n,form,binding]] of rows.entries()){
      const a={...appearance,form,binding,height:form==='scroll'?'pocket':'large'}
      const book=await item('book',title,{parent:shelves[n].id,order:i.toString(16)+'8',appearance:a})
      if(form==='volumes'){
        for(const [j,name] of ['Луна и планеты','Двойные звёзды','Туманности'].entries()){
          const v=await item('book',name,{parent:book.id,order:['3','8','c'][j],volumeNumber:j+1,appearance:{...a,form:'volume',binding:['#51476a','#435776','#5b507c'][j]}})
          const m=await api('newPage',{book:v.id,title:name}),e=await api('open',{id:m.id})
          await api('save',{id:m.id,etag:e.etag,title:m.title,body:j===1?'## Вечернее наблюдение\n\nНа границе созвездия Лебедя мы нашли двойную звезду. Один компонент золотистый, второй голубой.':'## '+name+'\n\nПолевые наблюдения обсерватории.'})
        }
      }
    }

    await wait(()=>visible('.stage .world')[0],'Обитель');await shot('hall')
    const navigate=async key=>{
      (await wait(()=>visible('[data-space-link='+key+']')[0],key)).click()
      await wait(()=>visible('.app[data-space='+key+']')[0],key)
    }
    await navigate('library')
    await wait(()=>visible('.shelf-book').length===rows.length,'шкафы')
    const sample=visible('.shelf-book').find(b=>b.getAttribute('aria-label')==='Лесные воды')
    sample.dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true}))
    await button('Оформление книги')
    await button('Отделка')
    for(const choice of ['cloth','copper']){
      const radio=await wait(()=>visible('dialog input[value="'+choice+'"]')[0],choice)
      radio.click()
      await wait(()=>radio.checked,choice)
    }
    await button('Обложка')
    ;(await wait(()=>visible('.cover-layouts input[value=royal]')[0],'Королевский')).click()
    await wait(()=>visible('.design-front .binding[data-layout=royal][data-material=cloth][data-finish=copper]')[0],'образец отделки')
    const picture=document.createElement('canvas')
    picture.getContext('2d').fillRect(0,0,75,125)
    const blob=await new Promise(resolve=>picture.toBlob(resolve))
    const drop=new DataTransfer()
    drop.items.add(new File([blob],'sample.png',{type:'image/png'}))
    const file=document.querySelector('dialog input[type=file]')
    file.files=drop.files
    file.dispatchEvent(new Event('change',{bubbles:true}))
    await wait(()=>visible('.design-front .art-photo img')[0]?.naturalWidth,'рисунок на обложке')
    const zoom=visible('.art-slider-zoom input')[0]
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(zoom,'160')
    zoom.dispatchEvent(new Event('input',{bubbles:true}))
    await wait(()=>visible('.design-front .art-photo img')[0]?.style.transform==='scale(1.6)','кадрирование рисунка')
    await button('Увеличить обложку')
    await wait(()=>visible('.cover-zoom .art-photo img')[0]?.naturalWidth,'увеличенная обложка')
    await button('Закрыть обложку')
    await button('Корешок')
    await wait(()=>visible('[data-section=spine] .heights')[0],'размеры корешка')
    await button('Сравнить')
    await wait(()=>visible('.design-caption')[0].innerText.includes('Исходный вид'),'сравнение')
    await button('К изменениям')
    await button('Обложка')
    await wait(()=>visible('.art-slider-zoom input')[0]?.value==='160','кадр после переключения раздела')
    await button('Сохранить')
    await wait(()=>visible('.shelf-book .binding[data-material=cloth][data-finish=copper]')[0],'сохранённая отделка')
    await shot('library')
    const spine=visible('.shelf-book').find(b=>b.getAttribute('aria-label')==='Атлас звёздного неба')
    spine.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}))
    await wait(()=>visible('.spine-card .binding.cover.volumes')[0]&&visible('.spine-card')[0].innerText.includes('Томов: 3'),'переплёт собрания')
    spine.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse'}))
    spine.dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true}))
    await wait(()=>visible('dialog .book-summary .binding.cover.volumes')[0],'сведения в меню')
    await button('Закрыть диалог')
    const search=visible('.library-search input')[0]
    search.focus()
    await wait(()=>visible('.search-results .cover.series').length===3,'обложки томов в поиске')
    const result=visible('.search-results button').find(b=>b.innerText.includes('Двойные звёзды'))
    if(!result.innerText.includes('Небесная обсерватория / Карты неба / Атлас звёздного неба'))throw Error('Путь к тому')
    search.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
    await button('Действия: Гербарий');await button('Изменить название')
    await wait(()=>visible('dialog input')[0]?.value==='Гербарий','имя');await shot('named')
    await button('Закрыть диалог');await button('Действия: Гербарий');await button('Удалить название')
    await wait(()=>visible('dialog[aria-label="Удалить название полки"]')[0],'подтверждение')
    await button('Удалить название')
    await wait(()=>!visible('[data-size=compact] .shelf-board')[1].querySelector('span'),'полка без таблички')
    await shot('unnamed')
    await navigate('observatory');await button('Практика');await shot('observatory')
    await navigate('mastery');await shot('mastery');await navigate('forge');await shot('forge')
    await navigate('companion');await shot('companion');await navigate('library')
    const large=visible('[data-size=large]')[0];large.scrollIntoView({block:'center'})
    const group=visible('.shelf-book').find(b=>b.getAttribute('aria-label')==='Атлас звёздного неба')
    group.scrollIntoView({block:'center'});await delay(350)
    const from=group.getBoundingClientRect(),to=visible('[data-size=compact] .shelf-space')[0].getBoundingClientRect()
    // Drive synthetic pointer events directly to the captured spine in this isolated WebView.
    // Playwright also exercises the real browser capture path with mouse input.
    const pointer={bubbles:true,pointerId:42,pointerType:'mouse',isPrimary:true,button:0}
    group.setPointerCapture=()=>{}
    group.dispatchEvent(new PointerEvent('pointerdown',{...pointer,buttons:1,clientX:from.left+8,clientY:from.top+12}))
    const atTarget={...pointer,clientX:to.right-28,clientY:to.top+36}
    group.dispatchEvent(new PointerEvent('pointermove',{...atTarget,buttons:1}))
    await wait(()=>visible('[data-size=compact] .shelf-drop[data-target=true]')[0],'подсветка полки')
    await wait(()=>visible('.drag-ghost')[0],'перенос')
    group.dispatchEvent(new PointerEvent('pointerup',atTarget))
    delete group.setPointerCapture
    await wait(()=>visible('[data-size=compact] .shelf-book').some(b=>b.getAttribute('aria-label')==='Атлас звёздного неба'),'перенос группы')
    await button('Атлас звёздного неба');await wait(()=>visible('.volume-cover').length===3,'тома')
    visible('.volume-cover')[1].click();await wait(()=>visible('.manuscript')[0]?.textContent.includes('двойную звезду'),'страница тома')
    await button('Действия страницы');await button('Выйти из режима письма');await navigate('hall')
    await wait(()=>visible('.resume-reading .cover.series')[0],'обложка недавнего тома')
    await navigate('forge');await navigate('library')
    await wait(()=>visible('.manuscript')[0]?.textContent.includes('двойную звезду'),'возврат в том')
    await button('Вернуться к собранию');await button('← К шкафам');await button('Действия: Кабинет натуралиста');await button('Название и оформление')
    const size=visible('dialog select').find(s=>s.labels[0].innerText.includes('Размер шкафа'))
    size.value='large';size.dispatchEvent(new Event('change',{bubbles:true}));await button('Сохранить');await wait(()=>visible('[data-size=large]').length===2,'увеличение шкафа')
    console.warn('REALM_SCREEN_DONE')
  }catch(e){console.error('REALM_SCREEN_ERROR '+String(e))}
})()
