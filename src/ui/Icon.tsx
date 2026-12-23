export const paths = {
  replay:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8-13 8z',
  hall:'M3 21V10l5 3V9l4-7 4 7v4l5-3v11zM10 21v-4a2 2 0 0 1 4 0v4M12 9v1',
  library:'M3 4v16h4V4z M7 6h4v14H7z M12 5l4-1 5 15-4 1z M3 8h4m-4 9h8',
  observatory:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M3 19C-3 14 21 0 22 6s-18 17-19 13M12 3V1m0 22v-2',
  mastery:'M3 8l4-5h10l4 5-9 13zM3 8h18M8 8l4 13 4-13-4-5z',
  forge:'M2 6h20c0 4-3 6-7 6v2c0 3 2 4 4 5H6c2-1 4-2 4-5v-2H7zM4 9h17',
  companion:'M12 21C8 20 7 17 8 14 3 14 2 8 2 4c5 1 8 3 10 8 2-5 5-7 10-8 0 4-1 10-6 10 1 3 0 6-4 7ZM12 6V2M10 4h4',
  back:'M21 12H4m7-7-7 7 7 7',
  next:'M3 12h17m-7-7 7 7-7 7',
  contents:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
  sync:'M8 20V4L3 9m13-5v16l5-5',
  heading:'M4 5v14M14 5v14M4 12h10M17 14c.5-3 5-2.5 4 .5L17 19h5',
  bold:'M6 4h7a4 4 0 0 1 0 8H6zM6 12h8a4 4 0 0 1 0 8H6z',
  italic:'M10 4h9M5 20h9M15 4 9 20',
  underline:'M5 3v7a7 7 0 0 0 14 0V3M4 21h16',
  strike:'M18 7C17 2 6 3 6 8c0 2 2 3 5 4m3 0c7 2 4 8-2 8-3 0-5-1-6-3M3 12h18',
  quote:'M4 13h6V6H3v6c0 4 1 5 4 7m8-6h6V6h-7v6c0 4 1 5 4 7',
  highlight:'m5 15 10-11 6 6-11 10-5-5zm3-3 5 5M6 16l-3 4h5l1-1',
  ordered:'M3 5l2-1v5m-2 6a2 2 0 1 1 4 0l-4 5h4M11 6h10m-10 6h10m-10 6h10',
  link:'m10 14 4-4M8 11l-2 2a4 4 0 0 0 6 6l3-3M9 8l3-3a4 4 0 0 1 6 6l-2 2',
  undo:'M4 11h11a5 5 0 0 1 0 10h-4M10 5l-6 6 6 6',
  redo:'M20 11H9a5 5 0 0 0 0 10h4M14 5l6 6-6 6',
  image:'M3 4h18v16H3zM3 17l5-5 4 4 4-6 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  ink:'M5 19 12 3l7 16M8 13h8',
  up:'m6 15 6-6 6 6',
  down:'m6 9 6 6 6-6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon:'M21 14a9 9 0 1 1-11-11 9 9 0 0 0 11 11Z',
  type:'M3 20 9 4l6 16M5 15h8m2-4q6-3 6 2v7m0-5q-7-1-5 4 2 2 5-1',
}

export function Icon({name}:{name:keyof typeof paths}){
  return <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={name==='more'?3:name==='bold'?2.8:1.65} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
