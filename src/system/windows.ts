export const desktop = () => '__TAURI_INTERNALS__' in window

export function onOpenHall(open:()=>void) {
  if (!desktop()) return null
  return import('@tauri-apps/api/event').then(({listen}) => listen('realm-open-hall',open))
}

export async function guardWindowClose(unsaved:()=>boolean, save:()=>Promise<boolean>) {
  const {getCurrentWindow} = await import('@tauri-apps/api/window')
  const handle = getCurrentWindow()
  return handle.onCloseRequested(async event => {
    if (!unsaved()) return
    event.preventDefault()
    if (await save()) await handle.destroy()
  })
}

export async function openCompanion() {
  if (!desktop()) throw new Error('Спутник открывается в Windows-приложении Realms of Mastery.')
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('open_companion')
}
export async function activateHall() {
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke<void>('activate_hall')
}
export async function dragSpirit() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  await getCurrentWindow().startDragging()
}
export async function closeSpirit() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  await getCurrentWindow().close()
}
export async function sizeSpirit(expanded: boolean) {
  const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window')
  await getCurrentWindow().setSize(new LogicalSize(expanded ? 264 : 112, expanded ? 152 : 104))
}
