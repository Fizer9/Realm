// The moon is centred at x=0 in all four layers. Only the sky effects and
// foreground lights change between frames. Repaint the scenery on resize.
type Fill = string | CanvasGradient | CanvasPattern
type Point = [number,number]
export type Layers = Record<'sky'|'heavens'|'land'|'lights',CanvasRenderingContext2D>

export function landscape(layers:Layers,w:number,h:number) {
  const small = w/h <= .8
  const W = 900 * w / h
  const scale = small ? Math.min(.72,W/615) : Math.min(1,W/1230)
  const x = W * (small ? .5 : .723), y = small ? 0 : (1-scale)*390
  const L = -x/scale - 10, R = (W-x)/scale + 10
  const topY = -y/scale, bottomY = (900-y)/scale
  function layer(ctx:CanvasRenderingContext2D, animated=false) {
    const canvas = ctx.canvas
    const d = Math.min(devicePixelRatio, animated ? 1.5 : 2, 2560/w, 2000/h)
    canvas.width = Math.round(w*d)
    canvas.height = Math.round(h*d)
    ctx.scale(canvas.width/W,canvas.height/900)
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    return ctx
  }
  const heaven = layer(layers.heavens,true), lights = layer(layers.lights,true)
  let c = layer(layers.sky)
  const stars:[number,number,number][] = [], flags:Point[] = [], windows:Point[] = []
  let seed=1397
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const between=(a:number,b:number)=>a+rnd()*(b-a)

  const [top,mid,sky,light,far,ridge,stone,shadow,black,gold,white] =
    ['#0d102a','#343065','#8064af','#f5afd3','#665096','#4b3c82','#292453','#171536','#0c0c20','#ffe3ab','#fff4db']
  const cy = 267, rad = 92
  function gradient(y1:number,y2:number,colors:string[]){
    let g=c.createLinearGradient(0,y1,0,y2)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function rect(x:number,y:number,w:number,h:number,color:Fill){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(x:number,y:number,r:number,color:Fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
  function glow(x:number,y:number,r:number,color:string){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');disc(x,y,r,g)
  }
  function line(x:number,y:number,u:number,v:number,color:Fill,width=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function poly(color:Fill,...points:number[]){
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath();c.fillStyle=color;c.fill()
  }
  function star(x:number,y:number,s:number,color:Fill){
    poly(color,x,y-s*1.5,x+s*.19,y-s*.21,x+s,y,x+s*.19,y+s*.21,x,y+s*1.5,x-s*.19,y+s*.21,x-s,y,x-s*.19,y-s*.21)
  }

  rect(L,topY,R-L,bottomY-topY,gradient(0,625,[top,mid,sky,light]))
  glow(0,370,520,light+'a0')
  for(let i=0;i<1600;i++){
    const x=between(L,R),y=rnd()*540,s=rnd()**5*1.3+.28
    c.globalAlpha=between(.24,.92)
    if(i%40===0){stars.push([x,y,between(1.8,5)])}
    else disc(x,y,s,white)
  }
  c.globalAlpha=1
  glow(0,cy,rad*2.4,white+'9a')
  c.save()
  disc(0,cy,rad,gradient(cy-rad,cy+rad,[white,light]))
  c.clip()
  for(let i=0;i<900;i++)disc(between(-rad,rad),between(cy-rad,cy+rad),rnd()*8,sky+'09')
  c.restore()
  // Broken banks of clouds with lit edges.
  for(let i=0;i<76;i++){
    let u=between(L,R),v=between(136,577),size=between(40,245)
    if(Math.abs(u)<160&&v<335)continue
    for(let j=0;j<45;j++){
      const k=between(-1,1),z=(1-k*k)*size
      rect(u+k*size,v+between(-.09,.08)*z,between(1,z*.85),between(.3,3.1),white+'12')
    }
  }
  c = layer(layers.land)
  function crag(x1:number,y1:number,x2:number,y2:number,scale:number,points:number[]){
    if(x2-x1<2){points.push(x2,y2);return}
    const x=(x1+x2)/2,y=(y1+y2)/2+between(-scale,scale)
    crag(x1,y1,x,y,scale*.57,points);crag(x,y,x2,y2,scale*.57,points)
  }
  function mountain(points:number[],col:Fill,bottom:number){
    let path=points.slice(0,2)
    for(let i=2;i<points.length;i+=2)crag(points[i-2],points[i-1],points[i],points[i+1],Math.min(34,(points[i]-points[i-2])*.14),path)
    poly(col,...path,points[points.length-2],bottom,points[0],bottom)
    return path
  }
  for(let j=0;j<3;j++){
    const y=430+j*61,pts=[]
    for(let u=L-80;u<R+150;u+=between(60,152)){
      pts.push(u,y+between(-89,80)+100*Math.exp(-u*u/70000))
    }
    mountain(pts,gradient(y-65,620,[[far,ridge,stone][j],j===2?ridge:light]),670)
  }
  // Mirrored sky and distant glints on the water.
  rect(L,620,R-L,bottomY,gradient(620,900,[ridge,stone,black]))
  glow(-50,628,194,light+'a5')
  for(let i=0;i<1550;i++){
    let y=between(622,910),u=between(L,R)
    rect(u,y,between(1,52),between(.3,1.6),Math.abs(u+70)<rnd()*130?white+'66':sky+'46')
  }
  function tower(u:number,y:number,b:number,height:number,flag=false){
    let roof=b*between(1.15,2.2)
    rect(u-b/2,y,b,height,stone)
    rect(u-b/2,y,b*.25,height,ridge)
    rect(u+b*.18,y,b*.32,height,shadow)
    for(let k=0;k<3;k++)rect(u-b*.6,y+5*k,b*1.2,2,shadow)
    poly(shadow,u-b*.65,y,u-b*.27,y-roof*.3,u,y-roof,u+b*.27,y-roof*.3,u+b*.65,y)
    poly(ridge,u-b*.65,y,u-b*.27,y-roof*.3,u,y-roof,u-b*.11,y)
    line(u,y-roof-13,u,y-roof+3,shadow,1.5)
    if(flag)flags.push([u,y-roof-13])
    for(let a=15;a<height-4;a+=14){
      for(let b1=-b*.29;b1<b*.36;b1+=6){
        let lit=rnd()>.49
        rect(u+b1,y+a,1.9,5,lit?gold:shadow)
        if(lit)glow(u+b1,y+a,7,gold+'6b')
      }
    }
  }
  // Old bridge, stronghold and the village at its feet.
  rect(-430,526,407,9,stone)
  for(let u=-416;u<-90;u+=34){
    c.beginPath();c.arc(u,552,19,Math.PI,2*Math.PI);c.lineWidth=5;c.strokeStyle=stone;c.stroke()
    rect(u+14,548,8,82,stone)
  }
  poly(stone,-464,540,-430,507,-372,520,-341,558,-322,633,-470,633)
  poly(stone,-470,629,-320,620,-263,626,-238,619,-214,626,-166,624,-108,603,-89,650,-470,662)
  mountain([-207,625,-117,562,-81,475,-39,458,37,470,120,454,150,541,235,581,308,605,382,638],gradient(453,645,[stone,shadow]),646)
  for(let i=0;i<20;i++){
    let u=between(-90,123)
    tower(u,between(396,448)+Math.abs(u)*.32,between(8,24),72)
  }
  tower(44,360,35,120,true);tower(10,390,43,102)
  tower(-19,354,23,110,true);tower(-43,403,32,95)
  tower(85,409,25,72);tower(38,425,50,94);tower(-4,443,24,82)
  for(let i=0;i<58;i++){
    let u=between(-126,176),y=between(472,515)+Math.abs(u)*.29,b=between(9,24)
    rect(u,y,b,22,stone);poly(shadow,u-2,y,u+b*.5,y-b*.6,u+b+2,y)
    rect(u+3,y+4,3,5,gold);glow(u+4,y+5,10,gold+'a8')
    if(y<507) windows.push([u+4,y+6])
  }
  mountain([-235,647,-122,560,-65,530,44,517,96,542,220,566,286,620,380,648],gradient(525,644,[stone,shadow]),649)
  for(let i=0;i<260;i++){
    let u=between(-149,240),y=between(535,611)+Math.abs(u)*.34
    if(y<640)rect(u,y,between(1,8),between(2,19),shadow+'69')
  }
  for(let k=0;k<2;k++){
    let u=-58+k*20
    for(let j=0;j<27;j++){
      let a=between(u,u+11-k*5)
      line(a,538+k*6,a+between(-5,3),653,light+'25',between(.4,1.5))
    }
    glow(u,651,34,light+'b5')
  }
  function fir(u:number,y:number,s:number,color:Fill){
    rect(u-s*.012,y-s,s*.024,s,color)
    for(let k=1;k<21;k++){
      let t=s*k/24,a=y-s+t
      for(let dir of [-1,1]){
        let b=u+t*dir*between(.09,.23)
        poly(color,u,a-s*.13,b,a,u+(b-u)*.65,a-s*.008,b+dir*s*.012,a+s*.035,u,a+s*.014)
      }
    }
  }
  for(let j=0;j<2;j++){
    for(let dir of [-1,1]){
      let start=(dir===1?110:-154)-dir*j*36, end=dir===1?R:L,pts=[]
      if((end-start)*dir<=0)continue
      for(let u=start;(u-end)*dir<48;u+=dir*44){
        let dist=Math.abs(u-start)
        pts.push(u,720+j*126-Math.min(370,dist*.53)+between(-24,24)+Math.max(0,105-dist*.85))
      }
      pts[1]=bottomY+400
      if(dir===-1){let rev=[];while(pts.length)rev.push(...pts.splice(-2));pts=rev}
      if(pts.length<4)continue
      let color=j?black:shadow,path=mountain(pts,color,bottomY+500)
      for(let i=0;i<path.length;i+=6){
        let u=path[i],s=Math.min(1,Math.abs(u-start)/260)*between(18,112)*(j+1)
        if(s>4)fir(u,path[i+1]+6,s,color)
      }
    }
  }
  // Grain on the static layers keeps the gradients from banding.
  const texture=document.createElement('canvas');texture.width=texture.height=160
  const g=texture.getContext('2d')
  if(g){
    const noise=g.createImageData(160,160)
    for(let i=0;i<noise.data.length;i+=4){
      noise.data[i]=noise.data[i+1]=noise.data[i+2]=rnd()*255;noise.data[i+3]=13
    }
    g.putImageData(noise,0,0)
    c.resetTransform()
    const grain=c.createPattern(texture,'repeat')
    if(grain)rect(0,0,c.canvas.width,c.canvas.height,grain)
  }

  const {sin,cos,PI} = Math, tau = 2*PI
  const birds = Array.from({length: 11}, () => [between(-285,-115),between(305,405),between(4,10)])
  const dust = Array.from({length: small ? 44 : 92}, () =>
      [between(L,R),rnd(),between(.7,2.3),between(9,25)])

  function firmament(t:number,emblem:Path2D|null,progress:number) {
    c = heaven
    c.clearRect(L,topY,R-L,bottomY-topY)
    for (const [x,y,r] of stars) {
      c.globalAlpha = .58+.4*sin(t*1.8+x)
      glow(x,y,16,white+'77')
      star(x,y,r,white)
    }
    c.globalAlpha = 1
    // A meteor with a tapering tail. Successive passes alternate sides of the moon.
    const pass = Math.floor(t/6)
    const age = (t%6-.35)/1.45
    if (age>0 && age<1) {
      const x = (pass%2 ? R-4 : -60)-age*330, y = 12+age*156
      const tail = c.createLinearGradient(x,y,x+165,y-78)
      tail.addColorStop(0,white)
      tail.addColorStop(1,'#ffdfcc00')
      c.globalAlpha = sin(PI*age)
      poly(tail,x,y-1.3,x+165,y-78,x,y+1.3)
      glow(x,y,18,white+'aa')
      star(x,y,4,white)
      c.globalAlpha = 1
    }

    // Engraved lunar dial with counter-rotating points of light.
    c.save()
    c.translate(0,cy)
    c.globalAlpha = .35+.15*cos(t*1.6)
    glow(0,0,200,white+'bf')
    c.globalAlpha = 1
    const entrance = Math.pow(Math.max(0,1-t/2),3)
    for (const r of [114,118,162,238]) {
      c.beginPath()
      c.arc(0,0,r,-PI/2,tau*(1-entrance)-PI/2)
      c.strokeStyle = gold+'99'
      c.lineWidth = .85
      c.stroke()
    }
    for (let i=0;i<120;i++) {
      const a = tau*i/120 + t*.043 - entrance*.45
      const dx = cos(a), dy = sin(a), r = 162 + (i%10 ? 4 : 12)
      line(dx*162,dy*162,dx*r,dy*r,gold+'a6',.9)
      if (i%15===0) {
        glow(dx*162,dy*162,19,gold+'99')
        star(dx*162,dy*162,(i===90 ? 16 : 8)+1.6*sin(t*2+i),white)
      }
    }
    for (let i=0;i<3;i++) {
      const a = i*tau/3 - t*.16 - .83
      for (let j=0;j<24;j++) {
        const angle = a+j*.013
        disc(238*cos(angle),238*sin(angle),1.55-j*.06,gold)
      }
      glow(238*cos(a),238*sin(a),14,white+'bc')
      star(238*cos(a),238*sin(a),5,white)
    }
    c.restore()

    // Birds follow a rising arc, with different wing beats and short glides.
    const flight = (t+5)%29-5
    c.globalAlpha = Math.min(1,(flight+5)/3,(24-flight)/4)
    for (const [u,v,s] of birds) {
      const x = u+flight*34, y = v-127*sin(flight*.13)+5*sin(u+t*1.6)
      const lift = s*(.32+.62*sin(t*7+v)*Math.max(0,sin(u+t*1.2)))
      c.beginPath()
      c.moveTo(x-s,y-lift)
      c.quadraticCurveTo(x-s*.5,y-lift*.76-1,x,y)
      c.quadraticCurveTo(x+s*.4,y-lift*.76-1,x+s,y-lift-1)
      c.lineTo(x,y+s*.29)
      c.fillStyle = shadow
      c.fill()
    }
    c.globalAlpha = 1

    if (emblem) {
      c.save()
      c.translate(0,cy)
      c.beginPath()
      c.arc(0,0,rad,0,tau)
      c.clip()
      const eclipse = 1-Math.pow(1-progress,4)
      disc((1-eclipse)*184,0,rad-3,gradient(-92,90,['#191940','#55407d']))
      c.globalAlpha = eclipse
      c.translate(0,-12)
      c.scale(3.8,3.8)
      c.translate(-12,-12)
      c.lineWidth = .85
      c.strokeStyle = gold
      c.lineJoin = c.lineCap = 'round'
      c.setLineDash([progress*115,.01+(1-progress)*115])
      c.stroke(emblem)
      c.restore()
    }
  }

  function village(t:number) {
    c = lights
    c.clearRect(L,topY,R-L,bottomY-topY)
    for (const [x,y] of flags) {
      for (let i=0;i<35;i++) {
        const wave = sin(i*.19-t*4+x)*i*.08
        rect(x+i,y+wave,1.3,9-i*.25,gold)
      }
    }
    for (const [x,y] of windows) {
      c.globalAlpha = .35+.32*sin(t*2+x)*cos(t*.61+y)
      glow(x,y,13,'#ffc275ce')
      rect(x-1,y-2,2,4,white)
    }
    // Falling water accelerates, then breaks into expanding ripples.
    for (let i=0;i<47;i++) {
      const k = i%2, p = (t*(.76+i%7*.04)+i*.381)%1
      const x = -57+k*20+i*7.31%(k ? 5 : 10)
      const y = 538+k*6+p*p*100
      c.globalAlpha = .5*sin(p*PI)
      line(x,y,x-1,y+5+p*24,'#ffe5fc',.9)
    }
    c.globalAlpha = 1
    glow(-43,650,42,light+'93')
    for (let i=0;i<4;i++) {
      const p = (t*.55+i*.25)%1
      c.globalAlpha = .7*(1-p)
      c.beginPath()
      c.ellipse(-44,653+p*5,58*p,5*p,0,0,PI)
      c.strokeStyle = white
      c.stroke()
    }
    for (let i=0;i<55;i++) {
      const x = -51+sin(i*31)*93+sin(i+t)*12
      const y = 653+i*17.8%142
      c.globalAlpha = .25+.24*sin(t*2.7+i)
      rect(x,y,4+i%18,1.3,white)
    }
    for (const [u,phase,r,duration] of dust) {
      const p = (t/duration+phase)%1
      const x = u+22*sin(phase*240+t*.58), y = 880-p*460
      c.globalAlpha = sin(p*PI)*(.63+.35*sin(t*2+u))
      glow(x,y,r*6,'#ffb85d8c')
      disc(x,y,r,gold)
    }
    c.globalAlpha = 1
  }

  return (t:number,emblem:Path2D|null,progress:number) => {
    firmament(t,emblem,progress)
    village(t)
  }
}
