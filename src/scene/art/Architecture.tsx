export function Architecture() {
  return <>
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop className="sky-top" stopColor="#684a74"/>
        <stop offset="1" className="sky-bottom" stopColor="#e9a77a"/>
      </linearGradient>
      <linearGradient id="stone" x2="1" y2=".2">
        <stop stopColor="#211724"/>
        <stop offset=".35" stopColor="#59414b"/>
        <stop offset=".65" stopColor="#59414b"/>
        <stop offset="1" stopColor="#211724"/>
      </linearGradient>
      <linearGradient id="ground" x2="0" y2="1">
        <stop stopColor="#211724"/>
        <stop offset="1" stopColor="#362733"/>
      </linearGradient>
      <linearGradient id="wood" x2="0" y2="1">
        <stop stopColor="#6c4637"/>
        <stop offset=".12" stopColor="#473027"/>
        <stop offset="1" stopColor="#201b20"/>
      </linearGradient>
      <radialGradient id="light">
        <stop stopColor="#ff9e5a" stopOpacity=".5"/>
        <stop offset="1" stopColor="#ff9e5a" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id="arcane">
        <stop stopColor="#c18af4" stopOpacity=".65"/>
        <stop offset="1" stopColor="#c18af4" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id="shade">
        <stop offset=".45" stopColor="#070810" stopOpacity="0"/>
        <stop offset="1" stopColor="#070810" stopOpacity=".65"/>
      </radialGradient>
      <linearGradient id="page" x2="0" y2="1">
        <stop stopColor="#f6e8c4"/>
        <stop offset="1" stopColor="#b99a70"/>
      </linearGradient>
      <linearGradient id="crystal" x2="1" y2="1">
        <stop stopColor="#fff1ff"/>
        <stop offset=".45" stopColor="#c18af4"/>
        <stop offset="1" stopColor="#45345c"/>
      </linearGradient>
      <filter id="glow">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <rect width="1440" height="850" fill="url(#sky)"/>
    <g className="stars" fill="#fff1e1">
      <circle cx="107" cy="137" r="0.7" opacity="0.70"/>
      <circle cx="545" cy="55" r="0.7" opacity="0.43"/>
      <circle cx="1151" cy="170" r="1.5" opacity="0.75"/>
      <circle cx="326" cy="69" r="1.5" opacity="0.56"/>
      <circle cx="1437" cy="125" r="1" opacity="0.18"/>
      <circle cx="893" cy="44" r="2" opacity="0.23"/>
      <circle cx="646" cy="229" r="0.7" opacity="0.79"/>
      <circle cx="189" cy="72" r="1" opacity="0.71"/>
      <circle cx="43" cy="149" r="2" opacity="0.56"/>
      <circle cx="543" cy="240" r="0.7" opacity="0.70"/>
      <circle cx="703" cy="267" r="2" opacity="0.32"/>
      <circle cx="1247" cy="327" r="1.5" opacity="0.19"/>
      <circle cx="1323" cy="262" r="2" opacity="0.64"/>
      <circle cx="1307" cy="305" r="2" opacity="0.53"/>
      <circle cx="859" cy="191" r="0.7" opacity="0.75"/>
      <circle cx="1321" cy="92" r="0.7" opacity="0.79"/>
      <circle cx="1347" cy="134" r="1" opacity="0.40"/>
      <circle cx="1135" cy="200" r="0.7" opacity="0.66"/>
      <circle cx="793" cy="293" r="1.5" opacity="0.19"/>
      <circle cx="1200" cy="45" r="1.5" opacity="0.19"/>
      <circle cx="720" cy="117" r="2" opacity="0.54"/>
      <circle cx="122" cy="327" r="1.5" opacity="0.84"/>
      <circle cx="1290" cy="119" r="2" opacity="0.84"/>
      <circle cx="314" cy="274" r="2" opacity="0.43"/>
      <circle cx="944" cy="22" r="0.7" opacity="0.27"/>
      <circle cx="395" cy="10" r="1.5" opacity="0.72"/>
      <circle cx="1402" cy="139" r="2" opacity="0.60"/>
      <circle cx="0" cy="55" r="0.7" opacity="0.52"/>
      <circle cx="181" cy="42" r="2" opacity="0.78"/>
      <circle cx="1097" cy="193" r="0.7" opacity="0.55"/>
      <circle cx="1300" cy="206" r="0.7" opacity="0.84"/>
      <circle cx="537" cy="241" r="0.7" opacity="0.68"/>
      <circle cx="685" cy="212" r="1.5" opacity="0.20"/>
      <circle cx="1302" cy="83" r="2" opacity="0.22"/>
      <circle cx="1390" cy="73" r="1.5" opacity="0.63"/>
      <circle cx="160" cy="321" r="0.7" opacity="0.69"/>
      <circle cx="793" cy="275" r="1.5" opacity="0.28"/>
      <circle cx="1343" cy="149" r="2" opacity="0.43"/>
      <circle cx="1095" cy="172" r="0.7" opacity="0.60"/>
      <circle cx="1206" cy="197" r="2" opacity="0.22"/>
      <circle cx="278" cy="232" r="0.7" opacity="0.41"/>
      <circle cx="1369" cy="230" r="1.5" opacity="0.47"/>
      <circle cx="57" cy="81" r="1.5" opacity="0.76"/>
      <circle cx="1054" cy="284" r="1" opacity="0.41"/>
      <circle cx="214" cy="279" r="1.5" opacity="0.33"/>
      <circle cx="1167" cy="174" r="0.7" opacity="0.36"/>
      <circle cx="1036" cy="124" r="1" opacity="0.77"/>
      <circle cx="541" cy="203" r="0.7" opacity="0.81"/>
      <circle cx="164" cy="100" r="1" opacity="0.69"/>
      <circle cx="35" cy="99" r="1.5" opacity="0.56"/>
      <circle cx="174" cy="307" r="1.5" opacity="0.24"/>
      <circle cx="1135" cy="275" r="1" opacity="0.80"/>
      <circle cx="1094" cy="69" r="2" opacity="0.51"/>
      <circle cx="815" cy="14" r="1.5" opacity="0.66"/>
      <circle cx="1183" cy="248" r="1.5" opacity="0.45"/>
      <circle cx="459" cy="256" r="1" opacity="0.59"/>
      <circle cx="12" cy="307" r="2" opacity="0.41"/>
      <circle cx="1197" cy="62" r="0.7" opacity="0.42"/>
      <circle cx="943" cy="185" r="2" opacity="0.39"/>
      <circle cx="443" cy="229" r="1.5" opacity="0.72"/>
      <circle cx="394" cy="92" r="2" opacity="0.83"/>
      <circle cx="127" cy="212" r="2" opacity="0.52"/>
      <circle cx="358" cy="286" r="2" opacity="0.43"/>
      <circle cx="606" cy="62" r="1.5" opacity="0.52"/>
      <circle cx="1239" cy="164" r="0.7" opacity="0.81"/>
      <circle cx="105" cy="300" r="2" opacity="0.38"/>
      <circle cx="953" cy="293" r="1.5" opacity="0.34"/>
      <circle cx="912" cy="136" r="2" opacity="0.56"/>
      <circle cx="704" cy="127" r="2" opacity="0.52"/>
      <circle cx="563" cy="172" r="0.7" opacity="0.30"/>
      <circle cx="40" cy="219" r="2" opacity="0.67"/>
      <circle cx="977" cy="273" r="0.7" opacity="0.50"/>
      <circle cx="1109" cy="72" r="1.5" opacity="0.76"/>
      <circle cx="452" cy="306" r="0.7" opacity="0.49"/>
      <circle cx="1231" cy="147" r="0.7" opacity="0.39"/>
      <circle cx="791" cy="116" r="0.7" opacity="0.76"/>
      <circle cx="583" cy="86" r="2" opacity="0.42"/>
      <circle cx="88" cy="310" r="0.7" opacity="0.51"/>
      <circle cx="337" cy="101" r="0.7" opacity="0.36"/>
      <circle cx="339" cy="271" r="1" opacity="0.38"/>
      <circle cx="957" cy="114" r="1.5" opacity="0.53"/>
      <circle cx="211" cy="226" r="1.5" opacity="0.72"/>
      <circle cx="1066" cy="34" r="2" opacity="0.45"/>
      <circle cx="918" cy="56" r="0.7" opacity="0.56"/>
      <circle cx="1339" cy="223" r="1.5" opacity="0.28"/>
      <circle cx="275" cy="99" r="1" opacity="0.83"/>
      <circle cx="76" cy="125" r="1" opacity="0.23"/>
      <circle cx="52" cy="5" r="2" opacity="0.62"/>
      <circle cx="1120" cy="15" r="0.7" opacity="0.80"/>
      <circle cx="504" cy="223" r="1.5" opacity="0.80"/>
      <circle cx="622" cy="57" r="1.5" opacity="0.63"/>
      <circle cx="665" cy="108" r="0.7" opacity="0.68"/>
      <circle cx="313" cy="238" r="1" opacity="0.46"/>
      <circle cx="1045" cy="222" r="2" opacity="0.56"/>
      <circle cx="798" cy="39" r="2" opacity="0.76"/>
      <circle cx="587" cy="71" r="2" opacity="0.67"/>
      <circle cx="218" cy="64" r="0.7" opacity="0.49"/>
      <circle cx="722" cy="282" r="0.7" opacity="0.48"/>
      <circle cx="722" cy="147" r="1.5" opacity="0.32"/>
      <circle cx="96" cy="54" r="0.7" opacity="0.58"/>
      <circle cx="665" cy="42" r="1" opacity="0.82"/>
      <circle cx="368" cy="214" r="1" opacity="0.77"/>
      <circle cx="287" cy="2" r="1" opacity="0.71"/>
      <circle cx="176" cy="169" r="0.7" opacity="0.25"/>
      <circle cx="448" cy="234" r="2" opacity="0.81"/>
      <circle cx="1354" cy="207" r="0.7" opacity="0.22"/>
      <circle cx="234" cy="236" r="0.7" opacity="0.27"/>
      <circle cx="84" cy="183" r="2" opacity="0.82"/>
      <circle cx="422" cy="122" r="1" opacity="0.71"/>
      <circle cx="699" cy="73" r="0.7" opacity="0.63"/>
      <circle cx="597" cy="167" r="2" opacity="0.41"/>
      <circle cx="468" cy="31" r="0.7" opacity="0.55"/>
      <circle cx="225" cy="127" r="1.5" opacity="0.34"/>
      <circle cx="1141" cy="0" r="1.5" opacity="0.79"/>
      <circle cx="1137" cy="188" r="1.5" opacity="0.60"/>
    </g>
    <circle className="sun" cx="1060" cy="170" r="58" fill="#ffe3b6" opacity=".85"/>
    <g className="clouds" fill="#f5d8ce" opacity=".24">
      <ellipse cx="753" cy="147" rx="142" ry="18"/>
      <ellipse cx="616" cy="290" rx="153" ry="9"/>
      <ellipse cx="617" cy="389" rx="162" ry="9"/>
      <ellipse cx="1224" cy="280" rx="75" ry="21"/>
      <ellipse cx="1373" cy="224" rx="143" ry="19"/>
      <ellipse cx="810" cy="183" rx="158" ry="15"/>
      <ellipse cx="717" cy="166" rx="89" ry="15"/>
      <ellipse cx="1379" cy="313" rx="119" ry="24"/>
      <ellipse cx="480" cy="413" rx="134" ry="14"/>
      <ellipse cx="693" cy="143" rx="98" ry="9"/>
      <ellipse cx="1465" cy="212" rx="164" ry="15"/>
      <ellipse cx="648" cy="224" rx="77" ry="13"/>
      <ellipse cx="1363" cy="181" rx="99" ry="12"/>
      <ellipse cx="50" cy="314" rx="72" ry="17"/>
      <ellipse cx="639" cy="196" rx="97" ry="22"/>
    </g>
    <polygon points="0,340 0,287 60,244 120,178 180,169 240,280 300,174 360,280 420,226 480,237 540,232 600,198 660,250 720,309 780,287 840,282 900,285 960,198 1020,211 1080,219 1140,264 1200,277 1260,211 1320,310 1380,204 1440,257 1440,850 0,850" fill="#6e7086" opacity="0.66"/>
    <polygon points="0,397 0,306 60,366 120,261 180,334 240,346 300,323 360,230 420,299 480,260 540,324 600,268 660,289 720,351 780,361 840,336 900,222 960,267 1020,299 1080,222 1140,354 1200,228 1260,319 1320,288 1380,288 1440,227 1440,850 0,850" fill="#555c70" opacity="0.75"/>
    <polygon points="0,454 0,338 60,419 120,387 180,346 240,352 300,373 360,315 420,370 480,297 540,413 600,316 660,408 720,385 780,381 840,412 900,284 960,368 1020,408 1080,310 1140,276 1200,376 1260,322 1320,279 1380,313 1440,288 1440,850 0,850" fill="#3d4d60" opacity="0.8400000000000001"/>
    <polygon points="0,511 0,388 60,462 120,426 180,459 240,369 300,471 360,345 420,402 480,474 540,428 600,472 660,442 720,347 780,456 840,469 900,376 960,361 1020,383 1080,396 1140,435 1200,378 1260,372 1320,455 1380,459 1440,470 1440,850 0,850" fill="#283b47" opacity="0.93"/>
    <g transform="translate(1020 270) scale(0.75)">
      <path d="M-90 0 Q0 -20 90 0 L35 55 L-10 105 L-65 45Z" fill="#506365"/>
      <path d="M-12 8 L-18 95 L-31 115" stroke="#b5dce1" strokeWidth="6" opacity=".6" fill="none"/>
      <path d="M-65 -3 V-43 H-48 V-75 L-39 -100 L-30 -75 V-32 H-12 V-105 L0 -140 L12 -105 V-32 H32 V-64 L43 -85 L54 -64 V-3Z" fill="#d8c8a7" stroke="#777985" strokeWidth="2"/>
    </g>
    <g transform="translate(580 350) scale(0.5)">
      <path d="M-90 0 Q0 -20 90 0 L35 55 L-10 105 L-65 45Z" fill="#506365"/>
      <path d="M-12 8 L-18 95 L-31 115" stroke="#b5dce1" strokeWidth="6" opacity=".6" fill="none"/>
      <path d="M-65 -3 V-43 H-48 V-75 L-39 -100 L-30 -75 V-32 H-12 V-105 L0 -140 L12 -105 V-32 H32 V-64 L43 -85 L54 -64 V-3Z" fill="#d8c8a7" stroke="#777985" strokeWidth="2"/>
    </g>
    <g transform="translate(1280 385) scale(0.4)">
      <path d="M-90 0 Q0 -20 90 0 L35 55 L-10 105 L-65 45Z" fill="#506365"/>
      <path d="M-12 8 L-18 95 L-31 115" stroke="#b5dce1" strokeWidth="6" opacity=".6" fill="none"/>
      <path d="M-65 -3 V-43 H-48 V-75 L-39 -100 L-30 -75 V-32 H-12 V-105 L0 -140 L12 -105 V-32 H32 V-64 L43 -85 L54 -64 V-3Z" fill="#d8c8a7" stroke="#777985" strokeWidth="2"/>
    </g>
    <path d="M0 0 H280 V495 H257 V240 Q257 146 140.0 60 Q23 146 23 240 V495 H0Z" fill="url(#stone)" fillRule="evenodd"/>
    <path d="M23 490 V240 Q23 146 140.0 60 Q257 146 257 240 V490" fill="none" stroke="#c6a17b" strokeWidth="5" opacity=".8"/>
    <path d="M32 480 V244 Q32 151 140.0 75 Q248 151 248 244 V480" fill="none" stroke="#c6a17b" strokeWidth="1.3" opacity=".75"/>
    <path d="M280 0 H550 V495 H527 V240 Q527 146 415.0 60 Q303 146 303 240 V495 H280Z" fill="url(#stone)" fillRule="evenodd"/>
    <path d="M303 490 V240 Q303 146 415.0 60 Q527 146 527 240 V490" fill="none" stroke="#c6a17b" strokeWidth="5" opacity=".8"/>
    <path d="M312 480 V244 Q312 151 415.0 75 Q518 151 518 244 V480" fill="none" stroke="#c6a17b" strokeWidth="1.3" opacity=".75"/>
    <path d="M550 0 H890 V495 H867 V210 Q867 116 720.0 30 Q573 116 573 210 V495 H550Z" fill="url(#stone)" fillRule="evenodd"/>
    <path d="M573 490 V210 Q573 116 720.0 30 Q867 116 867 210 V490" fill="none" stroke="#c6a17b" strokeWidth="5" opacity=".8"/>
    <path d="M582 480 V214 Q582 121 720.0 45 Q858 121 858 214 V480" fill="none" stroke="#c6a17b" strokeWidth="1.3" opacity=".75"/>
    <path d="M890 0 H1160 V495 H1137 V240 Q1137 146 1025.0 60 Q913 146 913 240 V495 H890Z" fill="url(#stone)" fillRule="evenodd"/>
    <path d="M913 490 V240 Q913 146 1025.0 60 Q1137 146 1137 240 V490" fill="none" stroke="#c6a17b" strokeWidth="5" opacity=".8"/>
    <path d="M922 480 V244 Q922 151 1025.0 75 Q1128 151 1128 244 V480" fill="none" stroke="#c6a17b" strokeWidth="1.3" opacity=".75"/>
    <path d="M1160 0 H1440 V495 H1417 V240 Q1417 146 1300.0 60 Q1183 146 1183 240 V495 H1160Z" fill="url(#stone)" fillRule="evenodd"/>
    <path d="M1183 490 V240 Q1183 146 1300.0 60 Q1417 146 1417 240 V490" fill="none" stroke="#c6a17b" strokeWidth="5" opacity=".8"/>
    <path d="M1192 480 V244 Q1192 151 1300.0 75 Q1408 151 1408 244 V480" fill="none" stroke="#c6a17b" strokeWidth="1.3" opacity=".75"/>
    <g>
      <rect x="-21" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="-12" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M-33 0 H33 V29 H-33Z M-34 479 H34 V511 H-34Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <g>
      <rect x="259" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="268" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M247 0 H313 V29 H247Z M246 479 H314 V511 H246Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <g>
      <rect x="529" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="538" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M517 0 H583 V29 H517Z M516 479 H584 V511 H516Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <g>
      <rect x="869" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="878" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M857 0 H923 V29 H857Z M856 479 H924 V511 H856Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <g>
      <rect x="1139" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="1148" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M1127 0 H1193 V29 H1127Z M1126 479 H1194 V511 H1126Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <g>
      <rect x="1419" y="0" width="42" height="510" fill="url(#stone)" stroke="#211724" strokeWidth="2"/>
      <rect x="1428" width="5" height="495" fill="#c6a17b" opacity=".45"/>
      <path d="M1407 0 H1473 V29 H1407Z M1406 479 H1474 V511 H1406Z" fill="#59414b" stroke="#c6a17b" strokeWidth="2"/>
    </g>
    <path d="M0 496 H1440 V850 H0Z" fill="url(#ground)"/>
    <path d="M0 497 H1440" stroke="#c6a17b" strokeWidth="3"/>
    <path d="M720 470 L-900 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-760 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-620 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-480 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-340 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-200 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L-60 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L80 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L220 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L360 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L500 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L640 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L780 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L920 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1060 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1200 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1340 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1480 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1620 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1760 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L1900 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L2040 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L2180 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M720 470 L2320 850" stroke="#c6a17b" strokeOpacity=".16"/>
    <path d="M0 525 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <path d="M0 555 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <path d="M0 598 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <path d="M0 655 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <path d="M0 735 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <path d="M0 840 H1440" stroke="#c6a17b" strokeOpacity=".22"/>
    <g transform="translate(720 681) scale(1 .29)" opacity=".65" stroke="#c6a17b" fill="none">
      <circle r="250" strokeWidth="5"/>
      <circle r="224" strokeWidth="1.5"/>
      <circle r="187" strokeWidth="2"/>
      <path d="M0 -200 L34 -35 L200 0 L34 35 L0 200 L-34 35 L-200 0 L-34 -35Z" strokeWidth="2"/>
      <circle r="64"/>
      <path d="M-138 -138 L138 138 M138 -138 L-138 138" strokeWidth="1.5"/>
    </g>
    <g>
      <rect x="24" y="200" width="210" height="310" rx="5" fill="#251e22" stroke="#c6a17b" strokeWidth="4"/>
      <rect x="33" y="235.5" width="11" height="46" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M35 242.5 h7 M35 275.5 h7" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="47" y="235.5" width="18" height="46" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M49 242.5 h14 M49 275.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="68" y="221.5" width="18" height="60" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M70 228.5 h14 M70 275.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="89" y="223.5" width="13" height="58" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M91 230.5 h9 M91 275.5 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="105" y="230.5" width="12" height="51" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M107 237.5 h8 M107 275.5 h8" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="120" y="222.5" width="10" height="59" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M122 229.5 h6 M122 275.5 h6" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="133" y="222.5" width="18" height="59" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M135 229.5 h14 M135 275.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="154" y="221.5" width="8" height="60" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M156 228.5 h4 M156 275.5 h4" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="165" y="223.5" width="10" height="58" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M167 230.5 h6 M167 275.5 h6" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="178" y="220.5" width="18" height="61" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M180 227.5 h14 M180 275.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="199" y="219.5" width="15" height="62" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M201 226.5 h11 M201 275.5 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="217" y="222.5" width="18" height="59" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M219 229.5 h14 M219 275.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <path d="M28 284.5 h202" stroke="#8e674d" strokeWidth="7"/>
      <rect x="33" y="302.0" width="8" height="53" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M35 309.0 h4 M35 349.0 h4" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="44" y="302.0" width="15" height="53" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M46 309.0 h11 M46 349.0 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="62" y="296.0" width="12" height="59" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M64 303.0 h8 M64 349.0 h8" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="77" y="293.0" width="17" height="62" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M79 300.0 h13 M79 349.0 h13" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="97" y="308.0" width="11" height="47" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M99 315.0 h7 M99 349.0 h7" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="111" y="312.0" width="13" height="43" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M113 319.0 h9 M113 349.0 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="127" y="298.0" width="9" height="57" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M129 305.0 h5 M129 349.0 h5" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="139" y="292.0" width="14" height="63" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M141 299.0 h10 M141 349.0 h10" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="156" y="292.0" width="9" height="63" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M158 299.0 h5 M158 349.0 h5" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="168" y="306.0" width="9" height="49" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M170 313.0 h5 M170 349.0 h5" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="180" y="309.0" width="14" height="46" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M182 316.0 h10 M182 349.0 h10" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="197" y="291.0" width="18" height="64" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M199 298.0 h14 M199 349.0 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="218" y="297.0" width="15" height="58" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M220 304.0 h11 M220 349.0 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <path d="M28 358.0 h202" stroke="#8e674d" strokeWidth="7"/>
      <rect x="33" y="370.5" width="18" height="58" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M35 377.5 h14 M35 422.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="54" y="376.5" width="13" height="52" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M56 383.5 h9 M56 422.5 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="70" y="373.5" width="18" height="55" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M72 380.5 h14 M72 422.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="91" y="376.5" width="12" height="52" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M93 383.5 h8 M93 422.5 h8" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="106" y="381.5" width="15" height="47" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M108 388.5 h11 M108 422.5 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="124" y="364.5" width="9" height="64" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M126 371.5 h5 M126 422.5 h5" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="136" y="364.5" width="16" height="64" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M138 371.5 h12 M138 422.5 h12" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="155" y="385.5" width="13" height="43" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M157 392.5 h9 M157 422.5 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="171" y="366.5" width="10" height="62" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M173 373.5 h6 M173 422.5 h6" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="184" y="365.5" width="18" height="63" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M186 372.5 h14 M186 422.5 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="205" y="369.5" width="10" height="59" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M207 376.5 h6 M207 422.5 h6" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="218" y="366.5" width="16" height="62" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M220 373.5 h12 M220 422.5 h12" stroke="#c6a77f" strokeOpacity=".6"/>
      <path d="M28 431.5 h202" stroke="#8e674d" strokeWidth="7"/>
      <rect x="33" y="444.0" width="15" height="58" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M35 451.0 h11 M35 496.0 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="51" y="445.0" width="8" height="57" rx="1" fill="#3c6457" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M53 452.0 h4 M53 496.0 h4" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="62" y="449.0" width="12" height="53" rx="1" fill="#51404a" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M64 456.0 h8 M64 496.0 h8" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="77" y="440.0" width="16" height="62" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M79 447.0 h12 M79 496.0 h12" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="96" y="458.0" width="11" height="44" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M98 465.0 h7 M98 496.0 h7" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="110" y="448.0" width="15" height="54" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M112 455.0 h11 M112 496.0 h11" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="128" y="440.0" width="8" height="62" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M130 447.0 h4 M130 496.0 h4" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="139" y="438.0" width="14" height="64" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M141 445.0 h10 M141 496.0 h10" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="156" y="446.0" width="13" height="56" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M158 453.0 h9 M158 496.0 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="172" y="457.0" width="8" height="45" rx="1" fill="#76423b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M174 464.0 h4 M174 496.0 h4" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="183" y="449.0" width="13" height="53" rx="1" fill="#66507b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M185 456.0 h9 M185 496.0 h9" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="199" y="438.0" width="11" height="64" rx="1" fill="#43536b" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M201 445.0 h7 M201 496.0 h7" stroke="#c6a77f" strokeOpacity=".6"/>
      <rect x="213" y="443.0" width="18" height="59" rx="1" fill="#8c6548" stroke="#b9a17c" strokeOpacity=".35"/>
      <path d="M215 450.0 h14 M215 496.0 h14" stroke="#c6a77f" strokeOpacity=".6"/>
      <path d="M28 505.0 h202" stroke="#8e674d" strokeWidth="7"/>
    </g>
  </>
}
