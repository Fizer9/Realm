import {useState, type CSSProperties} from 'react'
import {preference, setPreference} from '../system/preferences'
import {LibraryDialog} from './LibraryDialog'

const sizes=[16,18,20,22,24,26]
const spacings=[1.45,1.7,2]
const widths=[640,820,1000]

function initialSettings(){
  let saved
  try{saved=JSON.parse(preference('reading')??'{}')}catch{/* Use defaults for invalid preferences. */}
  return {
    size:sizes.includes(saved?.size)?Number(saved.size):18,
    spacing:spacings.includes(saved?.spacing)?Number(saved.spacing):1.7,
    width:widths.includes(saved?.width)?Number(saved.width):820,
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
      <div className="paper-sample" data-night={settings.night} style={reading.style}>
        Над башней поднималась луна. В её свете проступили очертания гор.
      </div>
      <label>Размер текста<select value={settings.size} onChange={e=>change({size:Number(e.target.value)})}>
        {sizes.map(n=><option key={n} value={n}>{n} px</option>)}
      </select></label>
      <label>Межстрочный интервал<select value={settings.spacing} onChange={e=>change({spacing:Number(e.target.value)})}>
        {spacings.map(n=><option key={n} value={n}>{String(n).replace('.',',')}</option>)}
      </select></label>
      <label>Ширина страницы<select value={settings.width} onChange={e=>change({width:Number(e.target.value)})}>
        {widths.map((n,i)=><option key={n} value={n}>{['Узкая','Обычная','Широкая'][i]}</option>)}
      </select></label>
      <label><input type="checkbox" checked={settings.night} onChange={e=>change({night:e.target.checked})}/>Ночной режим</label>
      <footer><button className="primary" onClick={close}>Готово</button></footer>
    </div>
  </LibraryDialog>
}
