import type {Appearance, Item, Place} from './collection'

type Finish = Pick<Appearance,'binding'|'trim'|'style'|'symbol'|'element'>

export const finishes = {
  observatory:{binding:'#283d64',trim:'#e5c889',style:'filigree',symbol:'☾',element:'astral'},
  herbarium:{binding:'#38533e',trim:'#c6a565',style:'plain',symbol:'❧',element:'nature'},
  ember:{binding:'#702e31',trim:'#e69f71',style:'bands',symbol:'✦',element:'fire'},
  frost:{binding:'#456582',trim:'#d3e9ef',style:'filigree',symbol:'◇',element:'ice'}
} satisfies Record<string,Finish>

export type Preset = keyof typeof finishes
export const presets = Object.keys(finishes) as Preset[]

export function finishBook(a:Appearance,preset:Preset):Appearance {
  return {...a,...finishes[preset]}
}

export function matchingPreset(a:Appearance) {
  return presets.find(id=>{
    const finish=finishes[id]
    return finish.binding===a.binding.toLowerCase() && finish.trim===a.trim.toLowerCase()
      && finish.style===a.style && finish.symbol===a.symbol && finish.element===a.element
  })
}

export function unchangedBook(item:Item,title:string,place:Place){
  const previous=item.place, a=place.appearance, b=previous.appearance
  return a && b && title===item.title && previous.parent===place.parent && previous.order===place.order
    && previous.volumeNumber===place.volumeNumber
    && (Object.keys(a) as (keyof Appearance)[]).every(key=>a[key]===b[key])
}
