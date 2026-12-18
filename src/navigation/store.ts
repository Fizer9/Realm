import { create } from 'zustand'
import type { Intensity } from '../effects/particles'
import {preference,setPreference} from '../system/preferences'

type State = {
  intensity: Intensity
  diagnostics: boolean
  sound: boolean
  reduce: boolean
  toggleMotion: () => void
  effects: (intensity: Intensity) => void
  toggleDiagnostics: () => void
  toggleSound: () => void
}
const intensity=preference('embers')
export const useHall = create<State>((set) => ({
  intensity: intensity==='0'?0:intensity==='50'?50:100,
  reduce: preference('reduce')==='true',
  toggleMotion:()=>set(s=>({reduce:!s.reduce})),
  diagnostics: false,
  sound: preference('sound')==='true',
  effects: intensity => set({ intensity }),
  toggleDiagnostics: () => set(s => ({ diagnostics: !s.diagnostics })),
  toggleSound: () => set(s => ({ sound: !s.sound })),
}))

useHall.subscribe((next,prev)=>{
  if(next.reduce!==prev.reduce)setPreference('reduce',String(next.reduce))
  if(next.sound!==prev.sound)setPreference('sound',String(next.sound))
  if(next.intensity!==prev.intensity)setPreference('embers',String(next.intensity))
})
window.addEventListener('storage',e=>{
  if(e.key==='realm.reduce')useHall.setState({reduce:e.newValue==='true'})
})
