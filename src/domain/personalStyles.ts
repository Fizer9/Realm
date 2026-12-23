import {finishOf,validFinish,type Finish} from './appearance'

export type PersonalStyle={name:string;finish:Finish}
export type StyleAction=
  | {kind:'save';name:string;finish:Finish}
  | {kind:'rename'|'duplicate';source:string;name:string}
  | {kind:'delete';source:string}

export function editStyles(styles:PersonalStyle[],action:StyleAction):PersonalStyle[]{
  const original=action.kind==='save'?undefined:styles.find(s=>s.name===action.source)
  if(action.kind!=='save'&&!original)throw Error('Стиль уже изменён. Откройте список заново.')
  if(action.kind==='delete')return styles.filter(s=>s!==original)

  const name=action.name.trim()
  if(!name||name.length>60)throw Error('Введите название до 60 символов.')
  const rename=action.kind==='rename'
  if(rename&&name===original?.name)return styles
  if(styles.some(s=>(!rename||s!==original)&&s.name.toLowerCase()===name.toLowerCase())){
    throw Error('Такое название уже занято.')
  }
  const finish=action.kind==='save'?action.finish:original!.finish
  if(!validFinish(finish))throw Error('Проверьте параметры оформления.')
  const next={name,finish:finishOf(finish)}
  return rename?styles.map(s=>s===original?next:s):[...styles,next]
}
