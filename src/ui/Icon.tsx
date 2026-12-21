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
  type:'M3 20 9 4l6 16M5 15h8m2-4q6-3 6 2v7m0-5q-7-1-5 4 2 2 5-1',
}

export function Icon({name}:{name:keyof typeof paths}){
  return <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={name==='more'?3:1.55} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
