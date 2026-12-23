import {useId,type ReactNode} from 'react'

export function Choices<T extends string>({label,values,value,onPick,caption,render,kind}:{
  label:string;values:readonly T[];value:T|undefined;onPick:(key:T)=>void;caption:(key:T)=>string
  render:(key:T)=>ReactNode;kind:string
}){
  const group=useId()
  return <div className={'design-choices '+kind} role="radiogroup" aria-label={label}>
    {values.map(key=><label key={key} title={caption(key)}>
      <input type="radio" aria-label={caption(key)} name={group} value={key} checked={value===key} onChange={()=>onPick(key)}/>
      {render(key)}
    </label>)}
  </div>
}
