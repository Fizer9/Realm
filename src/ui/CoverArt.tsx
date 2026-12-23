import type {Appearance} from '../domain/collection'

export function CoverArt({layout}:{layout:Appearance['layout']}){
  switch(layout){
    case 'illustrated':
      return <svg viewBox="0 0 120 76" stroke="currentColor" fill="none" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M2 74V19Q60-15 118 19V74Z M6 70V21Q60-10 114 21V70Z"/>
        <path d="M6 54 26 30 38 44 50 36 68 52 88 24 114 54M7 59 29 48 42 55 63 49 81 54 98 44 114 58"/>
        <path fill="currentColor" d="m26 30-13 17 11-8 2 5 3-6 9 6Zm62-6L70 49 84 37 83 43 90 35 100 39Z"/>
        <path d="M7 62H113M31 65H88M49 68H70M14 26h6m-3-3v6m82-9h5m-2.5-2.5v5M34 20h5m-2.5-2.5v5"/>
        {[12,20,27,93,101,108].map((x,i)=><path key={x} transform={`translate(${x} 70) scale(${[1,.78,.52,.55,.93,1.15][i]})`}
          fill="currentColor" d="M0 0v-4h-6l4-6h-3l4-6h-2l3-9 3 9H1l4 6H2l4 6H0Z"/>)}
      </svg>
    case 'grimoire':
      return <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="41" strokeDasharray="1 3"/>
        <path d="M50 4 82.5 82.5 4 50 82.5 17.5 50 96 17.5 17.5 96 50 17.5 82.5Z"/>
        <circle cx="50" cy="50" r="26"/>
        {[0,45,90,135,180,225,270,315].map(angle=><path key={angle} transform={`rotate(${angle} 50 50)`} fill="currentColor" d="M50 1 53 7 50 12 47 7Z"/>)}
      </svg>
    case 'royal':
      return <svg viewBox="0 0 112 80" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M34 20Q56 24 56 15Q56 24 78 20V42Q78 60 56 70Q34 60 34 42ZM39 26V42Q39 55 56 64Q73 55 73 42V26Q56 29 56 22Q56 29 39 26Z"/>
        <path fill="currentColor" d="M42 15 38 4 49 10 56 1 63 10 74 4 70 15Z"/>
        {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?'translate(112 0) scale(-1 1)':undefined}>
          <path d="M55 76Q20 67 15 41Q10 22 20 25Q25 27 20 32M29 61Q4 59 5 68Q6 74 14 69"/>
          <path fill="currentColor" d="M23 54Q8 52 3 37Q21 44 23 54M24 51Q19 38 27 33Q31 44 24 51M39 68Q24 78 16 68Q24 62 39 68"/>
        </g>)}
      </svg>
    case 'manuscript':
      return <svg viewBox="0 0 120 40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M49 21C34 4 15 9 20 19C26 29 38 7 7 20M71 21C86 4 105 9 100 19C94 29 82 7 113 20M4 24Q16 29 29 24T47 26M116 24Q104 29 91 24T73 26"/>
        <path fill="currentColor" d="M42 15Q34 1 24 6Q28 11 42 15M78 15Q86 1 96 6Q92 11 78 15"/>
      </svg>
    default:return null
  }
}
