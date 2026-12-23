import {artworkBytes,artworkEdge,initialCrop} from '../domain/artwork'
import type {Artwork} from '../domain/collection'

export async function importArtwork(encode:(edge:number,bytes:number)=>Promise<string>):Promise<Artwork>{
  const jpeg=await encode(artworkEdge,artworkBytes)
  return {jpeg,...initialCrop}
}
