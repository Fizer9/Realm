import {expect,test,vi} from 'vitest'
import {libraryState} from '../../src/application/libraryState'
import type {Catalog,Meta} from '../../src/domain/catalog'

const empty:Catalog={cases:[],shelves:[],books:[],pages:[],trash:[],root:''}
const page:Meta={id:'p',title:'Draft',revision:1,updatedAt:''}
const status={repo:'',bound:true,encrypted:false,pending:0,lastSuccess:'today',conflicts:[],root:''}

test('all spaces observe the latest page once and failed writes leave the snapshot intact',async()=>{
  const notify=vi.fn(),listener=vi.fn()
  const state=libraryState({list:async()=>empty,status:async()=>status},notify)
  await state.list()
  const unsubscribe=state.subscribe(listener)
  await state.record(Promise.resolve(page),p=>p)
  const updated={...page,title:'Final',revision:2}
  await state.record(Promise.resolve(updated),p=>p)
  expect(state.snapshot().catalog?.pages).toEqual([updated])
  const before=state.snapshot()
  await expect(state.record(Promise.reject(Error('failed')))).rejects.toThrow()
  expect(state.snapshot()).toBe(before)
  expect(notify).toHaveBeenCalledTimes(2)
  unsubscribe()
  await state.status()
  expect(listener).toHaveBeenCalledTimes(2)
})

test('reads crossing a write cannot lose the page or report it as synced',async()=>{
  let publish!:(data:Catalog)=>void
  const catalog=new Promise<Catalog>(resolve=>{publish=resolve})
  let finish!:(data:typeof status)=>void
  const sync=new Promise<typeof status>(resolve=>{finish=resolve})
  const list=vi.fn(async():Promise<Catalog>=>({...empty,pages:[page]})).mockImplementationOnce(()=>catalog)
  const state=libraryState({list,status:()=>sync},()=>{})
  const loading=state.list(), checking=state.status()
  await state.record(Promise.resolve(page),p=>p)
  publish(empty)
  finish(status)
  await Promise.all([loading,checking])
  expect(state.snapshot().catalog?.pages).toEqual([page])
  expect(state.snapshot().changed).toBe(true)
  await state.status()
  expect(state.snapshot().changed).toBe(false)
})

test('a sync result cannot hide the editor when a new draft needs recovery',async()=>{
  const list=vi.fn(async():Promise<Catalog>=>empty).mockResolvedValueOnce({...empty,pages:[page]})
  const state=libraryState({list,status:async()=>status},()=>{})
  await state.list()
  let editing=false
  const refresh=state.list(()=>!editing)
  editing=true
  await refresh
  expect(state.snapshot().catalog?.pages).toEqual([page])
})
