import { useEffect, useRef, useState } from 'react'
import type { Application } from 'pixi.js'
import { advance, createEmber, emberCount, maximumEmbers, shouldAnimate, type Intensity } from './particles'

type Settings = { intensity: Intensity; active: boolean; reduced: boolean }
type Props = Settings & { report: (renderer: string) => void }

export function Embers({ intensity, active, reduced, report }: Props) {
  const [fallback, setFallback] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const settings = useRef<Settings>({ intensity, active, reduced })
  const refresh = useRef<(() => void) | null>(null)
  useEffect(() => {
    settings.current = { intensity, active, reduced }
    refresh.current?.()
  }, [intensity, active, reduced])

  useEffect(() => {
    const element = host.current!
    if (matchMedia('(pointer: coarse)').matches) {
      setFallback(true)
      report('CSS · мобильные эффекты')
      return
    }
    let disposed = false
    let release: (() => void) | undefined
    async function attach() {
      const { Application, Sprite, Texture, RendererType } = await import('pixi.js')
      await import('pixi.js/unsafe-eval')
      if (disposed) return
      const app: Application = new Application()
      const canvas = document.createElement('canvas')
      await app.init({
        canvas, preference: 'webgl', backgroundAlpha: 0, autoStart: false, sharedTicker: false,
        resolution: Math.min(devicePixelRatio || 1, 1.5), autoDensity: true, antialias: false,
      })
      if (disposed) { app.destroy(true, { children: true }); return }
      release = () => app.destroy(true, { children: true })
      if (app.renderer.type !== RendererType.WEBGL) throw new Error('WebGL unavailable')
      const stamp = document.createElement('canvas')
      stamp.width = stamp.height = 48
      const ctx = stamp.getContext('2d')!
      const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24)
      glow.addColorStop(0, '#fff6c9')
      glow.addColorStop(0.16, '#ffc66c')
      glow.addColorStop(0.48, '#ff7e303f')
      glow.addColorStop(1, '#ff642000')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, 48, 48)
      const texture = Texture.from(stamp)
      const embers = Array.from({ length: maximumEmbers }, () => {
        const ember = createEmber()
        const sprite = new Sprite(texture)
        sprite.anchor.set(0.5)
        sprite.width = sprite.height = ember.diameter
        app.stage.addChild(sprite)
        return { ember, sprite }
      })
      const draw = (dt: number) => {
        const count = emberCount(settings.current.intensity)
        for (let i = 0; i < count; i++) {
          const { ember, sprite } = embers[i]
          advance(ember, dt)
          sprite.position.set(ember.x * app.screen.width, ember.y * app.screen.height)
          sprite.alpha = ember.brightness * (0.87 + 0.13 * Math.sin(ember.phase * 2))
        }
      }
      const apply = () => {
        const { intensity, active, reduced } = settings.current
        embers.forEach(({ sprite }, i) => { sprite.visible = i < emberCount(intensity) })
        app.stop()
        draw(0)
        app.render()
        if (shouldAnimate(intensity, active, reduced)) app.start()
      }
      app.ticker.add(tick => draw(tick.deltaMS / 1000))
      element.append(canvas)
      const resize = () => {
        app.renderer.resize(Math.max(1, element.clientWidth), Math.max(1, element.clientHeight))
        apply()
      }
      const observer = new ResizeObserver(resize)
      observer.observe(element)
      refresh.current = apply
      release = () => {
        observer.disconnect()
        app.stop()
        app.destroy(true, { children: true })
        texture.destroy(true)
      }
      resize()
      setFallback(false)
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
      let renderer = 'WebGL'
      if (gl) {
        const debug = gl.getExtension('WEBGL_debug_renderer_info')
        renderer = (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? 'WebGL 2' : 'WebGL 1')
        if (debug) renderer += ' · ' + gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
      }
      report(renderer)
    }
    attach().catch(() => { if (!disposed) { release?.(); release = undefined; refresh.current = null; setFallback(true); report('SVG · эффекты WebGL недоступны') } })
    return () => { disposed = true; refresh.current = null; release?.() }
  }, [report])
  return <div className="embers" aria-hidden="true"><div ref={host} className="embers"/>
    {fallback && Array.from({ length: emberCount(intensity) / 3 }, (_, i) => <span className="fallback-ember" key={i}
      style={{ left: ((i * 37.7 + 3) % 100) + '%', top: ((i * 23.7 + 5) % 100) + '%',
        width: 2 + i % 3, height: 2 + i % 3, opacity: 0.33 + i % 5 / 9, animationDelay: -(i % 7) + 's' }}/>)}
  </div>
}
