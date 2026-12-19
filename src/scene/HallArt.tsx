import hall from './hall.webp'
import tower from './tower.webp'

// Static renders of the preview landscape keep the Hall off the main thread.
export function HallArt(){
  return <picture className="world" aria-hidden="true">
    <source media="(max-aspect-ratio: 4/5)" srcSet={tower}/>
    <img src={hall} alt="" draggable={false}/>
  </picture>
}
