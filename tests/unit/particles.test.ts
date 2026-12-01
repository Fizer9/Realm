import { describe, expect, it } from 'vitest'
import { advance, createEmber, emberCount, shouldAnimate } from '../../src/effects/particles'
import { destinations, isDestination, rooms } from '../../src/navigation/rooms'

describe('слой огоньков', () => {
  it('использует один пул для трёх интенсивностей', () => {
    expect([emberCount(0), emberCount(50), emberCount(100)]).toEqual([0, 42, 84])
  })
  it('останавливает движение без фокуса, при нулевой интенсивности и сокращённом движении', () => {
    expect(shouldAnimate(50, true, false)).toBe(true)
    expect(shouldAnimate(100, false, false)).toBe(false)
    expect(shouldAnimate(0, true, false)).toBe(false)
    expect(shouldAnimate(100, true, true)).toBe(false)
  })
  it('ограничивает перемещение после длинного кадра и возвращает искру снизу', () => {
    const ember = createEmber(() => 0.5)
    advance(ember, 12)
    expect(ember.y).toBeCloseTo(0.5 - 0.05 * ember.speed)
    ember.y = -0.021
    advance(ember, 0)
    expect(ember.y).toBeGreaterThan(1)
  })
})
describe('навигация зала', () => {
  it('связывает четыре комнаты и спутника с предметами внутри сцены', () => {
    expect(destinations).toHaveLength(5)
    for (const key of destinations) {
      expect(isDestination(key)).toBe(true)
      expect(rooms[key].x).toBeGreaterThan(0)
      expect(rooms[key].labelY).toBeLessThan(100)
    }
    expect(isDestination('__proto__')).toBe(false)
    expect(isDestination(undefined)).toBe(false)
  })
})
