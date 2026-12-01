export function MasteryRelic() {
  return <>
    <g className="prop prop-mastery" data-tool="mastery" transform="translate(936.0 408.0) scale(1.0)">
      <ellipse cy="-5" rx="107" ry="120" fill="url(#arcane)"/>
      <path d="M-57 82 L-44 61 H44 L57 82Z M-31 61 V5 H31 V61Z" fill="url(#stone)" stroke="#c6a17b" strokeWidth="2"/>
      <g className="levitate">
        <ellipse cy="-28" rx="58" ry="58" fill="none" stroke="#c6a17b" strokeWidth="3"/>
        <ellipse cy="-28" rx="48" ry="48" fill="none" stroke="#c18af4" strokeDasharray="2 9" strokeWidth="2"/>
        <path d="M0 -91 L31 -38 L18 12 L0 32 L-18 12 L-31 -38Z" fill="url(#crystal)" stroke="#e8dbff" strokeWidth="2"/>
        <path d="M0 -91 L0 32 M-31 -38 L31 -38 M-31 -38 L0 10 L31 -38" stroke="#eee6ff" strokeOpacity=".7" fill="none"/>
      </g>
    </g>
  </>
}
