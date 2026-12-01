export async function openCompanion() {
  if (!('__TAURI_INTERNALS__' in window)) throw new Error('Спутник открывается в Windows-приложении Realms of Mastery.')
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
