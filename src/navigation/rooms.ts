export const rooms = {
  library: { name: 'Великая библиотека', short: 'Библиотека' },
  observatory: { name: 'Астральная обсерватория', short: 'Обсерватория' },
  mastery: { name: 'Чертог мастерства', short: 'Мастерство' },
  forge: { name: 'Кузница созидания', short: 'Кузница' },
  companion: { name: 'Магический спутник', short: 'Спутник' },
} as const
export type Destination = keyof typeof rooms
export type Room = Exclude<Destination, 'companion'>
export type Space = Destination | 'hall'
export const destinations = Object.keys(rooms) as Destination[]
export function isDestination(value: string | undefined): value is Destination {
  return !!value && Object.hasOwn(rooms, value)
}
