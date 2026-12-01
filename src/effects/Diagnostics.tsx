import { useEffect, useState } from 'react'
export function Diagnostics({ active, renderer }: { active: boolean; renderer: string }) {
  const [sample, setSample] = useState<{ fps: number; ms: number } | null>(null)
  useEffect(() => {
    setSample(null)
    if (!active) return
    let start = 0, count = 0, id = 0
    function frame(now: number) {
      if (!start) start = now
      else count++
      if (now - start >= 1000 && count) {
        const ms = (now - start) / count
        setSample({ fps: 1000 / ms, ms })
        start = now
        count = 0
      }
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [active])
  return <output className="diagnostics">{!active ? 'Пауза' : sample ? sample.fps.toFixed(1) + ' FPS · ' + sample.ms.toFixed(1) + ' мс' : 'Замер…'}<small>{renderer}</small></output>
}
