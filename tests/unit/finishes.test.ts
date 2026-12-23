import {test,expect} from 'vitest'
import contract from '../binding-contract.json'
import {classic,finishBook,finishOf,matchingPreset,unchangedBook} from '../../src/domain/appearance'
import {defaults,type Appearance,type Item} from '../../src/domain/collection'
import {personalStyles} from '../../src/application/personalStyles'
import {validatePlace} from '../../src/storage/wire'

const original=finishBook({...defaults,description:'Notes',manualWidth:71},'ember')
const book:Item={title:'Book',id:'b',etag:'v1',revision:1,place:{
  parent:'5ea51999-d48f-47ab-a91d-000000000002',order:'8',appearance:original
}}
const custom={...original,treatment:contract.valid} as Appearance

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
