export const rooms = {
  library: { name: 'Великая библиотека', short: 'Библиотека', description: 'Гримуары и записи', glyph: '❧', x: 18.4, y: 50, labelY: 71 },
  observatory: { name: 'Астральная обсерватория', short: 'Обсерватория', description: 'Связи между знаниями', glyph: '✧', x: 50, y: 19, labelY: 29 },
  mastery: { name: 'Чертог мастерства', short: 'Мастерство', description: 'Навыки и летопись', glyph: '♜', x: 65, y: 48, labelY: 57 },
  forge: { name: 'Кузница созидания', short: 'Кузница', description: 'Проекты и задачи', glyph: '✦', x: 81, y: 48, labelY: 57 },
  companion: { name: 'Магический спутник', short: 'Спутник', description: 'Огненный элементаль', glyph: '❖', x: 87, y: 73, labelY: 82 },
} as const
export type Destination = keyof typeof rooms
export type Room = Exclude<Destination, 'companion'>
export type PanelSize = 'compact' | 'normal' | 'full'
export const destinations = Object.keys(rooms) as Destination[]
export function isDestination(value: string | undefined): value is Destination {
  return !!value && Object.hasOwn(rooms, value)
}
