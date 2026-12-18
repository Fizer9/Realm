import { useSyncExternalStore } from 'react'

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
