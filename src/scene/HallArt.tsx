import { memo } from 'react'
import { Architecture } from './art/Architecture'
import { LibraryShelves } from './art/LibraryShelves'
import { AstralObservatory } from './art/AstralObservatory'
import { CreationForge } from './art/CreationForge'
import { MasteryRelic } from './art/MasteryRelic'
import { CompanionRelic } from './art/CompanionRelic'
import { HallLighting } from './art/HallLighting'

export const HallArt = memo(function HallArt() {
  return <svg className="world" viewBox="0 0 1440 850" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <Architecture />
    <g className="hall-sides"><LibraryShelves /><CreationForge /><CompanionRelic /></g>
    <AstralObservatory />
    <MasteryRelic />
    <HallLighting />
  </svg>
})
