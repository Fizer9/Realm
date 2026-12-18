type Key = 'reduce' | 'sound' | 'embers' | 'lastPage'

export function preference(key:Key) {
  try { return localStorage.getItem('realm.'+key) }
  catch { return null }
}

export function setPreference(key:Key, value:string|null) {
  try {
    if (value === null) localStorage.removeItem('realm.'+key)
    else localStorage.setItem('realm.'+key,value)
  } catch { /* Preferences remain active for this session. */ }
}
