import {useId,useRef,useState,type ReactNode} from 'react'
import {flushSync} from 'react-dom'

const names={book:'Книга',cover:'Обложка',spine:'Корешок',finish:'Отделка'}
type Section=keyof typeof names
const sections=Object.keys(names) as Section[]

export function DesignTabs(panels:Record<Section,ReactNode>){
  const id=useId()
  const [current,select]=useState<Section>('book')
  const buttons=useRef<Partial<Record<Section,HTMLButtonElement>>>({})
  return <div className="design-fields" onInvalidCapture={event=>{
    // Native validation runs before submit. Reveal the first invalid field before focus moves.
    const field=event.target as HTMLInputElement
    if(field!==event.currentTarget.querySelector('input:invalid,select:invalid,textarea:invalid'))return
    const target=field.closest<HTMLElement>('[role=tabpanel]')?.dataset.section as Section
    if(target&&target!==current)flushSync(()=>select(target))
  }}>
    <div role="tablist" aria-label="Оформление книги" className="design-tabs">
      {sections.map((key,index)=><button type="button" role="tab" key={key}
        id={id+'-tab-'+key} aria-controls={id+'-'+key} aria-selected={current===key}
        tabIndex={current===key?0:-1} ref={el=>{if(el)buttons.current[key]=el}}
        onClick={()=>select(key)} onKeyDown={e=>{
          const n=sections.length
          const next=e.key==='ArrowRight'?(index+1)%n:e.key==='ArrowLeft'?(index+n-1)%n:
            e.key==='Home'?0:e.key==='End'?n-1:null
          if(next===null)return
          e.preventDefault()
          select(sections[next])
          buttons.current[sections[next]]?.focus()
        }}>{names[key]}</button>)}
    </div>
    {/* Keep each scroll container and any incomplete input alive for the entire draft. */}
    {sections.map(key=><div key={key} role="tabpanel" className="design-panel" data-section={key}
      id={id+'-'+key} aria-labelledby={id+'-tab-'+key} hidden={key!==current}>
      {panels[key]}
    </div>)}
  </div>
}
