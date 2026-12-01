import { memo } from 'react'
import { Architecture } from './art/Architecture'
import { LibraryShelves } from './art/LibraryShelves'
import { AstralObservatory } from './art/AstralObservatory'
import { CreationForge } from './art/CreationForge'
import { MasteryRelic } from './art/MasteryRelic'
import { CompanionRelic } from './art/CompanionRelic'
import { HallLighting } from './art/HallLighting'
import { isDestination, type Destination } from '../navigation/rooms'

export const HallArt = memo(function HallArt({ choose }: { choose: (key: Destination) => void }) {
  return <svg className="world" viewBox="0 0 1440 850" preserveAspectRatio="none" aria-hidden="true"
    onClick={event => {
      const target = (event.target as Element).closest<SVGGElement>('[data-tool]')?.dataset.tool
      if (isDestination(target)) choose(target)
    }}>
    <Architecture /><LibraryShelves /><AstralObservatory /><CreationForge />
    <MasteryRelic /><CompanionRelic /><g pointerEvents="none"><HallLighting /></g>
  </svg>
})
