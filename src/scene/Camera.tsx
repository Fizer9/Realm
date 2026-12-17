import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'

import {useHall} from '../navigation/store'

const media = matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(update: () => void) {
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}
export function useReducedMotion(){
  const system=useSyncExternalStore(subscribe,()=>media.matches)
  const manual=useHall(s=>s.reduce)
  return system||manual
}

export function Camera({ focused, origin, reduced, children }: {
  focused: boolean; origin: string; reduced: boolean; children: ReactNode
}) {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let disposed = false
    let stop: (() => void) | undefined
    const camera = element.current!
    const scale = focused ? 1.43 : 1
    import('motion').then(({ animate }) => {
      if (disposed) return
      const animation = animate(camera, { scale }, { duration: reduced ? 0 : 0.34, ease: [0.2, 0.75, 0.25, 1] })
      stop = () => animation.stop()
    }).catch(() => {
      if (disposed) return
      camera.style.transition = reduced ? 'none' : 'transform .34s ease-out'
      camera.style.transform = 'scale(' + scale + ')'
    })
    return () => { disposed = true; stop?.() }
  }, [focused, reduced])
  return <div ref={element} className="camera" style={{ transformOrigin: origin }}>{children}</div>
}
