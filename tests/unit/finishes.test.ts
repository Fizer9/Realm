import {test,expect} from 'vitest'
import contract from '../binding-contract.json'
import {classic,coverDefaults,finishBook,finishOf,matchingPreset,newVolume,restoreDesign,spineDefaults,unchangedBook} from '../../src/domain/appearance'
import {defaults,type Appearance,type Item} from '../../src/domain/collection'
import {personalStyles} from '../../src/application/personalStyles'
import {validatePlace} from '../../src/storage/wire'
import {artworkBytes,panArtwork,setArtwork} from '../../src/domain/artwork'

const original=finishBook({...defaults,description:'Notes',manualWidth:71},'ember')
const book:Item={title:'Book',id:'b',etag:'v1',revision:1,place:{
  parent:'5ea51999-d48f-47ab-a91d-000000000002',order:'8',appearance:original
}}
const custom={...original,treatment:contract.valid} as Appearance

test('each design section restores only its own fields and preserves the book text',()=>{
  const text={description:'New notes',author:'A',subtitle:'B',form:'book' as const}
  const draft:Appearance={...finishBook(original,'frost'),...text,artwork:contract.artwork,layout:'illustrated',
    border:'double',coverType:{...coverDefaults,size:110},spineType:{...spineDefaults,direction:'down'},
    height:'large',thickness:'manual',manualWidth:48,
    treatment:{...classic,material:'cloth',corners:'show',frame:'hide',bands:'hide'}}
  const cover=restoreDesign(draft,original,'cover')
  expect(cover).toEqual({...draft,artwork:undefined,layout:undefined,border:undefined,coverType:undefined,
    treatment:{...classic,material:'cloth',bands:'hide'}})
  const spine=restoreDesign(draft,original,'spine')
  expect(spine).toEqual({...draft,height:original.height,thickness:original.thickness,manualWidth:original.manualWidth,
    spineType:undefined,style:original.style,treatment:{...draft.treatment,bands:'auto'}})
  const finish=restoreDesign(draft,original,'finish')
  expect(finish).toEqual({...draft,binding:original.binding,trim:original.trim,symbol:original.symbol,
    element:original.element,treatment:{...draft.treatment,material:'leather'}})
  const all=restoreDesign(draft,original,'all')
  expect(all).toEqual({...original,...text})
  expect(restoreDesign(restoreDesign(cover,original,'spine'),original,'finish')).toEqual(all)
})

test('new finishes share the Windows storage contract and keep older book data readable',()=>{
  expect(validatePlace('grimoires',book.place)).toBe(true)
  expect(validatePlace('grimoires',{...book.place,appearance:custom})).toBe(true)
  for(const invalid of contract.invalid){
    const appearance={...original,treatment:{...contract.valid,...invalid}} as Appearance
    expect(validatePlace('grimoires',{...book.place,appearance})).toBe(false)
  }
  expect(unchangedBook(book,book.title,{...book.place,appearance:custom})).toBe(false)
  const edited={...book,place:{...book.place,appearance:custom}}
  expect(unchangedBook(edited,book.title,structuredClone(edited.place))).toBe(true)
  expect(unchangedBook(edited,book.title,book.place)).toBe(false)
  expect(unchangedBook(book,book.title,{...book.place,appearance:{...original,treatment:classic}})).toBe(true)
  expect(matchingPreset(custom)).toBeUndefined()
  expect(finishBook(custom,'ember')).toEqual(original)
})

test('cover and spine lettering use the shared Windows contract and preserve book identity',()=>{
  const named={...original,author:'A',subtitle:'B'}
  const design={...named,layout:'royal',border:'dotted',coverType:contract.letters,spineType:{...contract.letters,direction:'down'}} as Appearance
  const valid=(appearance:Appearance)=>validatePlace('grimoires',{...book.place,appearance})
  expect(valid(design)).toBe(true)
  for(const invalid of contract.invalidLetters){
    for(const side of ['coverType','spineType']){
      expect(valid({...design,[side]:{...contract.letters,...invalid}})).toBe(false)
    }
  }
  for(const bad of [{layout:'unknown'},{border:'extra'},{author:'a'.repeat(161)},{subtitle:3}]){
    expect(valid({...design,...bad} as Appearance)).toBe(false)
  }
  expect(finishBook(design,'ember')).toEqual(named)
  expect(finishBook(original,design)).toEqual({...original,...finishOf(design)})
  for(const key of ['author','subtitle']){
    expect(finishOf(design)).not.toHaveProperty(key)
    expect(newVolume(design)).not.toHaveProperty(key)
  }
  const unchanged=(appearance:Appearance)=>unchangedBook(book,book.title,{...book.place,appearance})
  expect(unchanged({...original,layout:'classic',border:'auto',coverType:coverDefaults,spineType:spineDefaults})).toBe(true)
  for(const key of ['author','subtitle','layout','border','coverType','spineType'] as const){
    expect(unchanged({...original,[key]:design[key]})).toBe(false)
  }
})

test('framed artwork is validated with Windows cases, stays per book and is compared independently',()=>{
  const art=contract.artwork
  const design=setArtwork(original,art)
  const valid=(artwork:typeof art)=>validatePlace('grimoires',{...book.place,appearance:{...design,artwork}})
  expect(valid(art)).toBe(true)
  for(const bad of contract.invalidArtwork)expect(valid({...art,...bad})).toBe(false)
  expect(valid({...art,jpeg:'A'.repeat(artworkBytes*2)})).toBe(false)
  expect(finishOf(design)).not.toHaveProperty('artwork')
  expect(finishBook(original,design)).not.toHaveProperty('artwork')
  expect(finishBook(design,'frost').artwork).toEqual(art)
  expect(newVolume(design)).not.toHaveProperty('artwork')
  const saved={...book,place:{...book.place,appearance:design}}
  const unchanged=(appearance:Appearance)=>unchangedBook(saved,book.title,{...book.place,appearance})
  expect(unchanged(structuredClone(design))).toBe(true)
  expect(unchanged(setArtwork(design))).toBe(false)
  for(const key of ['x','y','zoom'] as const){
    expect(unchanged(setArtwork(design,{...art,[key]:art[key]+1}))).toBe(false)
  }
  const start={...art,zoom:100,x:50,y:50}
  expect(panArtwork(start,3,150,100,75,-30)).toEqual({...start,x:0})
  expect(panArtwork(start,.75,150,100,-1,-100)).toEqual({...start,y:100})
  expect(panArtwork({...start,zoom:200},1.5,150,100,15,25)).toEqual({...start,zoom:200,x:40,y:25})
})

test('personal styles keep only decorative choices and handle conflicts and failed writes',()=>{
  let saved:string|null=null,fail=true
  const repo=personalStyles({read:()=>saved,write:value=>{
    if(fail)throw Error('full')
    saved=value
  }})
  const initial=repo.load()
  const save=()=>repo.apply(initial,{kind:'save',name:' Moon ',finish:custom})
  expect(save).toThrow('full')
  expect(repo.load()).toEqual(initial)
  fail=false
  const one=save()
  expect(one.styles[0]).toEqual({name:'Moon',finish:finishOf(custom)})
  expect(one.styles[0].finish).not.toHaveProperty('description')
  expect(one.styles[0].finish).not.toHaveProperty('manualWidth')
  expect(save).toThrow('Список изменился')
  expect(()=>repo.apply(one,{kind:'duplicate',source:'Moon',name:'moon'})).toThrow('уже занято')
  expect(repo.apply(one,{kind:'rename',source:'Moon',name:'Moon'})).toBe(one)
  expect(repo.load()).toEqual(one)
})
