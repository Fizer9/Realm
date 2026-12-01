import { useSyncExternalStore } from 'react'
function subscribe(update: () => void) {
  window.addEventListener('focus', update)
  window.addEventListener('blur', update)
  document.addEventListener('visibilitychange', update)
  return () => {
    window.removeEventListener('focus', update)
    window.removeEventListener('blur', update)
    document.removeEventListener('visibilitychange', update)
  }
}
export function useActivity() {
  return useSyncExternalStore(subscribe, () => !document.hidden && document.hasFocus())
}
