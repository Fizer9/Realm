import { destinations, rooms, type Destination } from '../navigation/rooms'
export function HallLabels({ choose }: { choose: (key: Destination) => void }) {
  return <>
    {destinations.map(key => {
      const r = rooms[key]
      return <button key={key} className="hotspot" data-destination={key}
        style={{ left: r.x + '%', top: r.labelY + '%' }} onClick={() => choose(key)}>
        <i aria-hidden="true">{r.glyph}</i><span>{r.name}<small>{r.description}</small></span>
      </button>
    })}
  </>
}
