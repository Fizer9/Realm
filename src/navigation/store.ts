import { create } from 'zustand'
import type { Intensity } from '../effects/particles'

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
function preference(key:string){
  try{return localStorage.getItem('realm.'+key)}catch{return null}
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
  try{
    if(next.reduce!==prev.reduce)localStorage.setItem('realm.reduce',String(next.reduce))
    if(next.sound!==prev.sound)localStorage.setItem('realm.sound',String(next.sound))
    if(next.intensity!==prev.intensity)localStorage.setItem('realm.embers',String(next.intensity))
  }catch{/* Preferences remain active for this session. */}
})
window.addEventListener('storage',e=>{
  if(e.key==='realm.reduce')useHall.setState({reduce:e.newValue==='true'})
})
