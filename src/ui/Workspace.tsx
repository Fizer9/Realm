import { useEffect, useRef, type ReactNode } from 'react'
import { rooms, type PanelSize, type Room } from '../navigation/rooms'
export function Workspace({ room, size, resize, close, children }: {
  room: Room; size: PanelSize; resize: (size: PanelSize) => void; close: () => void; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className={'workspace ' + size} aria-labelledby="room-name"
    onCancel={e => { e.preventDefault(); close() }}>
    <header className="workspace-head"><i aria-hidden="true">{rooms[room].glyph}</i><h2 id="room-name">{rooms[room].name}</h2>
      <label className="size-select"><span className="sr-only">Размер окна</span><select value={size} onChange={e => resize(e.target.value as PanelSize)}>
        <option value="compact">Компактный</option><option value="normal">Обычный</option><option value="full">Полноэкранный</option>
      </select></label><button aria-label="Вернуться в зал" title="Вернуться в зал (Esc)" onClick={close}>✕</button></header>
    <div className="workspace-body">{children}</div>
  </dialog>
}
