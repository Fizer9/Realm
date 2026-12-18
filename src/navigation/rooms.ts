export const rooms = {
  library: { name: 'Великая библиотека', short: 'Библиотека', glyph: '❧' },
  observatory: { name: 'Астральная обсерватория', short: 'Обсерватория', glyph: '✧' },
  mastery: { name: 'Чертог мастерства', short: 'Мастерство', glyph: '♜' },
  forge: { name: 'Кузница созидания', short: 'Кузница', glyph: '✦' },
  companion: { name: 'Магический спутник', short: 'Спутник', glyph: '❖' },
} as const
export type Destination = keyof typeof rooms
export type Room = Exclude<Destination, 'companion'>
export type Space = Destination | 'hall'
export const destinations = Object.keys(rooms) as Destination[]
export function isDestination(value: string | undefined): value is Destination {
  return !!value && Object.hasOwn(rooms, value)
}
