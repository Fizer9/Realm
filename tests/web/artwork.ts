import type {Page} from '@playwright/test'

// Deterministic non-square PNG, with a visible focal point for crop checks.
export async function landscape(page:Page){
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=960
    canvas.height=480
    const g=canvas.getContext('2d')!
    const sky=g.createLinearGradient(0,0,0,480)
    for(const [n,colour] of ['#30457b','#bc7890','#ffc080','#9a6882','#243653'].entries())sky.addColorStop(n/4,colour)
    g.fillStyle=sky
    g.fillRect(0,0,960,480)
    g.fillStyle='#fff1bd'
    g.beginPath()
    g.arc(544,173,59,0,Math.PI*2)
    g.fill()
    for(let i=0;i<28;i++)g.fillRect(478+Math.sin(i*37)*52+i*2,275+5*i,135-i*4,2)
    for(const [colour,path] of [
      ['#905873','M0 80L128 180 268 97 400 220 540 254 680 180 761 221 960 91V271H0Z'],
      ['#513f69','M0 212L215 147 328 249 386 230 516 268 310 294H0Z M960 160L846 125 670 256 558 273 960 306Z'],
      ['#222442','M0 260L433 420 544 480H0Z M960 188L622 403 960 357Z']
    ]){
      g.fillStyle=colour
      g.fill(new Path2D(path))
    }
    for(let i=0;i<60;i++){
      const x=40+6*i,y=300+2*i,h=30+Math.sin(i*59)*21+(60-i)*1.5
      g.fill(new Path2D('M'+x+' '+(y-h)+'l'+h*.21+' '+h+'h-'+h*.42+'Z'))
    }
    return canvas.toDataURL().split(',')[1]
  })
  return {name:'evening.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}
}
