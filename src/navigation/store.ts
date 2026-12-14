import { create } from 'zustand'
import type { Intensity } from '../effects/particles'

type State = {
  intensity: Intensity
  diagnostics: boolean
  sound: boolean
  effects: (intensity: Intensity) => void
  toggleDiagnostics: () => void
  toggleSound: () => void
}
export const useHall = create<State>((set) => ({
  intensity: 100, diagnostics: false, sound: false,
  effects: intensity => set({ intensity }),
  toggleDiagnostics: () => set(s => ({ diagnostics: !s.diagnostics })),
  toggleSound: () => set(s => ({ sound: !s.sound })),
}))
