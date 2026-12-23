// Both the browser and WebView2 use the same local decoder. Never serialize the source file.
export async function readCoverImage(file:File,maxEdge:number,maxBytes:number){
  if(file.size>12*1024*1024)throw Error('Выберите файл до 12 МиБ.')
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const signature=String.fromCharCode(...header)
  if(!signature.startsWith('\xff\xd8\xff')&&!signature.startsWith('\x89PNG\r\n\x1a\n')&&
    !(signature.startsWith('RIFF')&&signature.endsWith('WEBP'))){
    throw Error('Выберите изображение PNG, JPEG или WebP.')
  }
  const image=await createImageBitmap(file)
  try{
    if(image.width*image.height>32_000_000)throw Error('Выберите изображение до 32 мегапикселей.')
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Не удалось подготовить изображение.')
    for(const edge of [maxEdge,Math.round(maxEdge*.625)]){
      const scale=Math.min(1,edge/Math.max(image.width,image.height))
      canvas.width=Math.max(1,Math.round(image.width*scale))
      canvas.height=Math.max(1,Math.round(image.height*scale))
      ctx.imageSmoothingQuality='high'
      ctx.fillStyle='#f1e2c4'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(image,0,0,canvas.width,canvas.height)
      for(const quality of [.88,.72,.55]){
        const url=canvas.toDataURL('image/jpeg',quality)
        if(!url.startsWith('data:image/jpeg;base64,'))break
        const jpeg=url.split(',')[1]
        if(jpeg.length<=Math.floor(maxBytes/3)*4)return jpeg
      }
    }
    throw Error('Не удалось уменьшить изображение. Попробуйте другой файл.')
  }finally{image.close()}
}
