/* Loaded only by the smoke build created by storage-smoke.mjs. */
(async()=>{
  const wait=async(fn,description)=>{
    const end=Date.now()+14000
    while(Date.now()<end){const value=fn();if(value)return value;await new Promise(r=>setTimeout(r,50))}
    throw Error('Ожидание: '+description+' · '+(document.querySelector('[role=alert]')?.textContent??document.querySelector('.manuscript')?.innerHTML.slice(-145)??'Нет страницы'))
  }
  const invoke=async(op,args={})=>window.__TAURI_INTERNALS__.invoke('library',{op,args})
  const status=await invoke('status')
  if(!/local\.realm\.archmage\.storage-smoke[\\/][a-f0-9-]{36}[\\/]/.test(status.root))return
  const visible=selector=>Array.from(document.querySelectorAll(selector)).filter(el=>el.getClientRects().length)
  const button=async name=>(await wait(()=>visible('button').find(el=>!el.disabled&&(el.getAttribute('aria-label')===name||el.textContent.trim()===name)),name)).click()
  const fill=async(label,value)=>{
    const field=await wait(()=>visible('input').find(el=>el.labels?.[0]?.textContent.trim()===label),label)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value)
    field.dispatchEvent(new Event('input',{bubbles:true}))
  }
  const testBook='Наблюдения над звёздами',text='Проверка созвездия'
  try{
    const start=await invoke('list')
    await (await wait(()=>document.querySelector('[data-space-link=library]'),'зал')).click()
    await wait(()=>visible('.collection-room').length,'шкафы')
    if(!start.books.some(b=>b.title===testBook)){
      await button('Создать шкаф');await fill('Название','Тестовый атлас');await button('Создать')
      await button('Добавить книгу на полку „Полка 1“');await fill('Название',testBook);await button('Создать')
      const editor=await wait(()=>visible('[contenteditable=true]')[0],'редактор')
      await button('Показать панель форматирования')
      editor.focus();document.execCommand('insertText',false,text)
      document.execCommand('selectAll',false);await button('Жирный')
      window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,code:'KeyS',bubbles:true}))
      await wait(()=>visible('[role=status]').some(el=>el.textContent.includes('Сохранено')),'сохранение')
      await button('Действия страницы');await button('Выйти из режима письма')
      await button('Книги')
      await wait(()=>visible('.shelf-book').length,'возврат')
      await invoke('book',{title:'smoke-phase-one'})
    }else{
      await button(testBook)
      await wait(()=>visible('[contenteditable=true] strong').some(el=>el.textContent===text),'форматирование после перезапуска')
      await button('Показать панель форматирования')
      const input=await wait(()=>visible('input[type=file]')[0],'PNG')
      const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+i6QAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0))
      const data=new DataTransfer();data.items.add(new File([png],'star.png',{type:'image/png'}));input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))
      await wait(()=>visible('img[alt="star.png"]').length,'изображение')
      await button('Действия страницы');await button('История версий')
      await wait(()=>visible('dialog[aria-label="История версий"] button').length>1,'история версий')
      await button('Закрыть диалог');await button('Действия страницы');await button('Удалить страницу')
      await wait(()=>visible('button').some(el=>el.textContent==='Создать первую страницу'),'корзина')
      await button('Действия страницы');await button('Корзина');await button('Восстановить «'+testBook+'»')
      await wait(()=>visible('img[alt="star.png"]').length,'восстановление PNG')
      await invoke('book',{title:'smoke-phase-two'})
    }
  }catch(e){await invoke('book',{title:'smoke-error '+String(e).slice(0,240)})}
})()

