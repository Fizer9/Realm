import {useState, type CSSProperties} from 'react'
import {preference, setPreference} from '../system/preferences'
import {Icon} from './Icon'
import {LibraryDialog} from './LibraryDialog'

const sizes=[16,18,20,22,24,26]
const spacings=[1.45,1.7,2]
const widths=[640,820,1000]

const defaults={size:18,spacing:1.7,width:820,night:false}

function initialSettings(){
  let saved
  try{saved=JSON.parse(preference('reading')??'{}')}catch{/* Use defaults for invalid preferences. */}
  return {
    size:sizes.includes(saved?.size)?Number(saved.size):18,
    spacing:spacings.includes(saved?.spacing)?Number(saved.spacing):defaults.spacing,
    width:widths.includes(saved?.width)?Number(saved.width):defaults.width,
    night:saved?.night===true,
  }
}

type Settings=ReturnType<typeof initialSettings>

export function useReadingSettings(){
  const [settings,setSettings]=useState(initialSettings)
  function change(update:Partial<Settings>){
    const next={...settings,...update}
    setSettings(next)
    setPreference('reading',JSON.stringify(next))
  }
  const style={
    '--text-size':settings.size+'px',
    '--leading':settings.spacing,
    '--paper-width':settings.width+'px',
  } as CSSProperties
  return {settings,change,style}
}

export function ReadingSettings({reading,close}:{reading:ReturnType<typeof useReadingSettings>;close:()=>void}){
  const {settings,change}=reading
  return <LibraryDialog title="Вид страницы" onClose={close}>
    <div className="reading-settings">
      <div className="reading-preview">
        <article className="paper-sample" data-night={settings.night} style={reading.style} aria-label="Пример страницы">
          <h2>Лунная тропа</h2>
          <p>Над башней поднималась луна. В её свете проступили очертания гор.</p>
          <p>За рекой начинался лес.</p>
        </article>
        <div className="width-guide" aria-hidden="true">
          <i style={{width:settings.width/10+'%'}}/>{settings.width} px
        </div>
      </div>
      <div className="reading-controls">
        <fieldset><legend>Размер текста</legend>
          <div className="reading-options text-sizes">{sizes.map(size=>
            <label key={size}><input type="radio" name="size" checked={settings.size===size}
              aria-label={size+' px'} onChange={()=>change({size})}/>
              <span aria-hidden="true" style={{fontSize:size}}>А</span>{size}</label>)}
          </div>
        </fieldset>
        <fieldset><legend>Межстрочный интервал</legend>
          <div className="reading-options">{spacings.map(spacing=>
            <label key={spacing}><input type="radio" name="spacing" checked={settings.spacing===spacing}
              onChange={()=>change({spacing})}/>
              <i className="line-sample" style={{height:Math.round((spacing-1)*12)+7}}/>{String(spacing).replace('.',',')}</label>)}
          </div>
        </fieldset>
        <fieldset><legend>Ширина страницы</legend>
          <div className="reading-options">{widths.map((width,i)=>
            <label key={width}><input type="radio" name="width" checked={settings.width===width}
              onChange={()=>change({width})}/>
              <i className="page-sample" style={{width:width/40}}/>{['Узкая','Обычная','Широкая'][i]}</label>)}
          </div>
        </fieldset>
        <fieldset><legend>Бумага</legend>
          <div className="reading-options">{[false,true].map(night=>
            <label key={String(night)} data-night={night}><input type="radio" name="paper" checked={settings.night===night}
              onChange={()=>change({night})}/><Icon name={night?'moon':'sun'}/>{night?'Ночной режим':'Дневной режим'}</label>)}
          </div>
        </fieldset>
      </div>
      <footer><button type="button" onClick={()=>change(defaults)}>Сбросить настройки</button>
        <button className="primary" onClick={close}>Готово</button></footer>
    </div>
  </LibraryDialog>
}
