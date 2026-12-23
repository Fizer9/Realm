import {editStyles,type StyleAction,type PersonalStyle} from '../domain/personalStyles'
import {validFinish} from '../domain/appearance'

export type StyleStore={read:()=>string|null;write:(data:string)=>void}

export function personalStyles(store:StyleStore){
  function load(){
    const raw=store.read()
    const styles:PersonalStyle[]=raw===null?[]:JSON.parse(raw)
    if(!Array.isArray(styles)||!styles.every(s=>typeof s?.name==='string'&&validFinish(s.finish))){
      throw Error('Не удалось прочитать сохранённые стили.')
    }
    return {raw,styles}
  }

  function apply(previous:ReturnType<typeof load>,action:StyleAction){
    const styles=editStyles(previous.styles,action)
    if(styles===previous.styles)return previous
    if(store.read()!==previous.raw)throw Error('Список изменился. Откройте «Мои стили» заново.')
    const raw=JSON.stringify(styles)
    store.write(raw)
    return {raw,styles}
  }
  return {load,apply}
}
