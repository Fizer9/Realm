export function HallLighting() {
  return <>
    <g opacity=".85">
      <path d="M95 0 Q130 48 90 147" stroke="#536847" strokeWidth="3" fill="none"/>
      <ellipse cx="115" cy="87" rx="10" ry="5" fill="#425e45" transform="rotate(-18 115 87)"/>
      <ellipse cx="77" cy="114" rx="10" ry="5" fill="#5a7553" transform="rotate(44 77 114)"/>
      <ellipse cx="109" cy="3" rx="12" ry="5" fill="#688057" transform="rotate(3 109 3)"/>
      <ellipse cx="91" cy="139" rx="11" ry="5" fill="#425e45" transform="rotate(23 91 139)"/>
      <ellipse cx="82" cy="12" rx="8" ry="5" fill="#688057" transform="rotate(-63 82 12)"/>
      <ellipse cx="107" cy="124" rx="13" ry="5" fill="#5a7553" transform="rotate(62 107 124)"/>
      <ellipse cx="73" cy="48" rx="9" ry="5" fill="#8b9d68" transform="rotate(-7 73 48)"/>
      <ellipse cx="90" cy="106" rx="14" ry="5" fill="#425e45" transform="rotate(36 90 106)"/>
      <ellipse cx="73" cy="91" rx="13" ry="5" fill="#425e45" transform="rotate(-15 73 91)"/>
      <ellipse cx="85" cy="22" rx="8" ry="5" fill="#8b9d68" transform="rotate(-21 85 22)"/>
      <ellipse cx="81" cy="21" rx="8" ry="5" fill="#5a7553" transform="rotate(49 81 21)"/>
      <ellipse cx="115" cy="111" rx="14" ry="5" fill="#425e45" transform="rotate(41 115 111)"/>
      <ellipse cx="72" cy="24" rx="11" ry="5" fill="#5a7553" transform="rotate(31 72 24)"/>
      <ellipse cx="115" cy="85" rx="12" ry="5" fill="#8b9d68" transform="rotate(-49 115 85)"/>
      <ellipse cx="90" cy="47" rx="8" ry="5" fill="#425e45" transform="rotate(48 90 47)"/>
    </g>
    <g opacity=".85">
      <path d="M1360 0 Q1395 48 1355 147" stroke="#536847" strokeWidth="3" fill="none"/>
      <ellipse cx="1359" cy="128" rx="12" ry="5" fill="#425e45" transform="rotate(-13 1359 128)"/>
      <ellipse cx="1385" cy="73" rx="12" ry="5" fill="#8b9d68" transform="rotate(-27 1385 73)"/>
      <ellipse cx="1354" cy="120" rx="12" ry="5" fill="#688057" transform="rotate(-57 1354 120)"/>
      <ellipse cx="1373" cy="120" rx="9" ry="5" fill="#688057" transform="rotate(19 1373 120)"/>
      <ellipse cx="1349" cy="121" rx="10" ry="5" fill="#8b9d68" transform="rotate(-24 1349 121)"/>
      <ellipse cx="1346" cy="118" rx="14" ry="5" fill="#8b9d68" transform="rotate(56 1346 118)"/>
      <ellipse cx="1374" cy="114" rx="14" ry="5" fill="#8b9d68" transform="rotate(46 1374 114)"/>
      <ellipse cx="1380" cy="75" rx="8" ry="5" fill="#5a7553" transform="rotate(54 1380 75)"/>
      <ellipse cx="1340" cy="82" rx="13" ry="5" fill="#688057" transform="rotate(-6 1340 82)"/>
      <ellipse cx="1383" cy="14" rx="9" ry="5" fill="#5a7553" transform="rotate(48 1383 14)"/>
      <ellipse cx="1377" cy="69" rx="10" ry="5" fill="#8b9d68" transform="rotate(-21 1377 69)"/>
      <ellipse cx="1367" cy="60" rx="13" ry="5" fill="#425e45" transform="rotate(33 1367 60)"/>
      <ellipse cx="1369" cy="16" rx="12" ry="5" fill="#5a7553" transform="rotate(-31 1369 16)"/>
      <ellipse cx="1344" cy="88" rx="9" ry="5" fill="#688057" transform="rotate(12 1344 88)"/>
      <ellipse cx="1360" cy="39" rx="9" ry="5" fill="#5a7553" transform="rotate(3 1360 39)"/>
    </g>
    <g>
      <ellipse cx="320" cy="445" rx="65" ry="65" fill="url(#light)"/>
      <path d="M307 433 H333 L328 464 H312Z" fill="#473038" stroke="#c6a17b" strokeWidth="2"/>
      <path d="M320 415 Q333 441 320 447 Q307 441 320 415" fill="#ffe1a4" filter="url(#glow)"/>
    </g>
    <g>
      <ellipse cx="1110" cy="445" rx="65" ry="65" fill="url(#light)"/>
      <path d="M1097 433 H1123 L1118 464 H1102Z" fill="#473038" stroke="#c6a17b" strokeWidth="2"/>
      <path d="M1110 415 Q1123 441 1110 447 Q1097 441 1110 415" fill="#ffe1a4" filter="url(#glow)"/>
    </g>
    <rect width="1440" height="850" fill="url(#shade)" pointerEvents="none"/>
  </>
}
