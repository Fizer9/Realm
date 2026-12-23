export function luminance(hex:string){
  const [red,green,blue]=[1,3,5].map(offset=>{
    const srgb=parseInt(hex.slice(offset,offset+2),16)/255
    return srgb<=0.04045?srgb/12.92:((srgb+0.055)/1.055)**2.4
  })
  return 0.2126*red+0.7152*green+0.0722*blue
}

const darkTitle='#2a2118', lightTitle='#fff3db'
const darkTitleLuminance=luminance(darkTitle), lightTitleLuminance=luminance(lightTitle)
export function contrastingInk(background:string){
  const surface=luminance(background)+0.05
  const dark=surface/(darkTitleLuminance+0.05), light=(lightTitleLuminance+0.05)/surface
  if(Math.max(dark,light)>=4.5)return dark>light?darkTitle:lightTitle
  // The two palette colors leave a gap on midtones. Black and white cover that range.
  return surface/0.05>=4.5?'#000000':'#ffffff'
}

// Adjust the displayed ink only. Keep the user's original colour in the document.
export function paperInk(hex:string,night:boolean){
  const channel=(i:number)=>parseInt(hex.slice(i,i+2),16)
  const channels=[channel(1),channel(3),channel(5)]
  const background=night?'#302c3b':'#efe2ca'
  const paper=luminance(background)+.05
  for(let step=0;step<=10;step++){
    const sample='#'+channels.map(c=>Math.round(c+((night?255:0)-c)*step/10).toString(16).padStart(2,'0')).join('')
    const ink=luminance(sample)+.05
    if((night?ink/paper:paper/ink)>=4.5)return sample
  }
  return contrastingInk(background)
}
