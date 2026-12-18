import {expect, test, vi} from 'vitest'
import {DraftQueue} from '../../src/application/drafts'
import type {Entry} from '../../src/domain/catalog'

const page = (revision:number):Entry => ({
  meta:{id:'page',title:'Title',revision,updatedAt:''},
  body:'',words:0,etag:String(revision)
})
const first = {title:'Title',body:'First'}
const second = {...first,body:'Second'}

test('overlapping flushes serialize edits against the latest saved version', async () => {
  let finish!:(entry:Entry)=>void
  const waiting = new Promise<Entry>(resolve => {finish=resolve})
  const save = vi.fn().mockReturnValueOnce(waiting).mockResolvedValueOnce(page(3))
  const queue = new DraftQueue({save})
  queue.select(page(1))
  queue.pending = first
  const onSaved = vi.fn()
  const one = queue.flush(onSaved)
  queue.pending = second
  const two = queue.flush(onSaved)
  expect(save).toHaveBeenCalledTimes(1)
  finish(page(2))
  await Promise.all([one,two])
  expect(save.mock.calls).toEqual([[{...first,id:'page',etag:'1'}],[{...second,id:'page',etag:'2'}]])
  expect(queue.current).toEqual(page(3))
  expect(queue.unsaved).toBe(false)
})

test('write failures leave the draft recoverable and release the queue', async () => {
  const save = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(page(2))
  const queue = new DraftQueue({save})
  queue.select(page(1))
  queue.pending = first
  await expect(queue.flush(vi.fn())).rejects.toThrow('offline')
  expect(queue.pending).toBe(first)
  expect(queue.saving).toBe(false)
  await queue.flush(vi.fn())
  expect(queue.unsaved).toBe(false)
})

test('an editor error during a save blocks further writes and navigation', async () => {
  const save = vi.fn().mockResolvedValue(page(2))
  const queue = new DraftQueue({save})
  queue.select(page(1))
  queue.pending = first
  const flush = queue.flush(vi.fn())
  queue.failure = 'unsupported'
  queue.pending = second
  await expect(flush).rejects.toThrow('unsupported')
  expect(queue.pending).toBe(second)
  expect(save).toHaveBeenCalledTimes(1)
})

test('title edits retain the latest body and cannot dismiss a formatting failure',async()=>{
  const queue=new DraftQueue({save:vi.fn()})
  queue.select(page(1))
  queue.edit({body:'Latest'})
  queue.failure='format'
  queue.edit({title:'Updated'})
  expect(queue.value).toEqual({title:'Updated',body:'Latest'})
  await expect(queue.flush(vi.fn())).rejects.toThrow('format')
  queue.edit({body:'Repaired'})
  expect(queue.value).toEqual({title:'Updated',body:'Repaired'})
  expect(queue.failure).toBe('')
})
