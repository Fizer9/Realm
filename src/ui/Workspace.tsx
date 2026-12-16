import type {ReactNode} from 'react'
import {rooms,type Destination} from '../navigation/rooms'

export function Workspace({room,active,inline,children}:{room:Destination;active:boolean;inline?:boolean;children:ReactNode}){
  return <section className={inline?'workspace workspace-inline':'workspace'} hidden={!active} data-space={room} aria-labelledby={'title-'+room}>
    <header className="workspace-head"><i aria-hidden="true">{rooms[room].glyph}</i>
      <h1 tabIndex={-1} id={'title-'+room}>{rooms[room].name}</h1></header>
    <div className="workspace-body">{children}</div>
  </section>
}
