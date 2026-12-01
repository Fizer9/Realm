import { create } from 'zustand'
import type { PanelSize, Room } from './rooms'
import type { Intensity } from '../effects/particles'

type State = {
  room: Room | null
  size: PanelSize
  intensity: Intensity
  diagnostics: boolean
  sound: boolean
  open: (room: Room | null) => void
  resize: (size: PanelSize) => void
  effects: (intensity: Intensity) => void
  toggleDiagnostics: () => void
  toggleSound: () => void
}
export const useHall = create<State>((set) => ({
  room: null, size: 'normal', intensity: 100, diagnostics: false, sound: false,
  open: room => set({ room }),
  resize: size => set({ size }),
  effects: intensity => set({ intensity }),
  toggleDiagnostics: () => set(s => ({ diagnostics: !s.diagnostics })),
  toggleSound: () => set(s => ({ sound: !s.sound })),
}))
