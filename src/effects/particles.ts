export type Intensity = 0 | 50 | 100
export const maximumEmbers = 84
export function emberCount(intensity: Intensity) {
  return maximumEmbers * intensity / 100
}
export function shouldAnimate(intensity: Intensity, active: boolean, reducedMotion: boolean) {
  return intensity > 0 && active && !reducedMotion
}
export type Ember = ReturnType<typeof createEmber>
export function createEmber(random = Math.random) {
  return {
    x: random(), y: random(), phase: random() * Math.PI * 2, speed: 0.023 + random() * 0.056,
    diameter: 4 + random() * 13, brightness: 0.29 + random() * 0.62,
  }
}
export function advance(ember: Ember, seconds: number) {
  const dt = Math.min(seconds, 0.05)
  ember.y -= ember.speed * dt
  ember.phase += dt * 1.18
  ember.x = (ember.x + Math.sin(ember.phase) * dt * 0.009 + 1.02) % 1.02
  if (ember.y < -0.02) ember.y += 1.04
}
