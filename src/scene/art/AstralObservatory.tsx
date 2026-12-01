export function AstralObservatory() {
  return <>
    <g className="prop prop-observatory" data-tool="observatory" transform="translate(720 165) scale(1.12)">
      <title>Астральная обсерватория</title>
      <ellipse cy="-28" rx="148" ry="118" fill="url(#arcane)" opacity=".7"/>
      <path d="M-48 -115 L-28 -86 M48 -115 L28 -86 M0 -122 V-94" stroke="#c6a17b" strokeWidth="1.7" opacity=".65"/>
      <path d="M-52 -115 H52" stroke="#c6a17b" strokeWidth="3"/>
      <ellipse cy="-28" rx="120" ry="50" fill="none" stroke="#c18af4" strokeWidth=".8" strokeDasharray="3 9" opacity=".7"/>
      <g className="levitate">
        <circle cy="-28" r="39" fill="#312b58" stroke="#c18af4" strokeWidth="2"/>
        <circle cy="-28" r="60" fill="none" stroke="#c6a17b" strokeWidth="5"/>
        <ellipse cy="-28" rx="74" ry="22" transform="rotate(-28 0 -28)" fill="none" stroke="#c6a17b" strokeWidth="4"/>
        <ellipse cy="-28" rx="69" ry="17" transform="rotate(37 0 -28)" fill="none" stroke="#c18af4" strokeWidth="2"/>
        <path d="M-28 -23 L-11 -43 L5 -17 L25 -36" stroke="#efd8ff" strokeWidth="1.5" fill="none"/>
        <circle cx="-28" cy="-23" r="3" fill="#fff0ff" filter="url(#glow)"/>
        <circle cx="-11" cy="-43" r="3" fill="#fff0ff" filter="url(#glow)"/>
        <circle cx="5" cy="-17" r="3" fill="#fff0ff" filter="url(#glow)"/>
        <circle cx="25" cy="-36" r="3" fill="#fff0ff" filter="url(#glow)"/>
      </g>
    </g>
  </>
}
