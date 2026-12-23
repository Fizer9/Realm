import {expect, test, vi} from 'vitest'
import contract from '../page-contract.json'
import {collectionActions} from '../../src/application/library'
import type {CollectionRepository, WriteItem} from '../../src/application/ports'
import {
  checkPageOwner, checkPlacement, existingCreation, removeContainer, splitCollection,
  togglePageLink, visibleCatalog, readingTarget, restoreOptions, type Catalog, type Meta
} from '../../src/domain/catalog'
import {defaults, type Item} from '../../src/domain/collection'
import {finishBook,matchingPreset,presets} from '../../src/domain/appearance'

const book:Item = {id:'book', title:'Book', place:{parent:'shelf',order:'8',appearance:defaults}, revision:1, etag:'v1'}
function page(id:string, grimoireId='book'):Meta {
  return {id, title:id, grimoireId, revision:1, updatedAt:''}
}
function fixture() {
  const data:Catalog = {
    root:'', cases:[], shelves:[], books:[book], trash:[page('deleted')],
    pages:[page('self'),page('sameBook'),page('otherBook','another')]
  }
  let counter = 0
  const repo = {
    list:vi.fn(async () => data),
    put:vi.fn(async (write:WriteItem) => ({
      ...book, ...write, id:'createId' in write ? write.createId : write.id, etag:'v2'
    })),
    remove:vi.fn(async () => {}),
    newPage:vi.fn(async () => page('copy'))
  } satisfies CollectionRepository
  const actions = collectionActions(repo, () => (++counter).toString(16).padStart(32,'0'))
  return {data, repo, actions}
}

test.each(presets)('applying %s changes only the finish',id=>{
  const before={...defaults,form:'volume' as const,description:'Example',manualWidth:72}
  const next=finishBook(before,id)
  expect(matchingPreset(next)).toBe(id)
  expect(matchingPreset({...next,symbol:''})).toBeUndefined()
  expect(next).toMatchObject({form:'volume',description:'Example',manualWidth:72,height:before.height,thickness:before.thickness})
  expect(before.binding).toBe(defaults.binding)
})

test('unchanged appearance skips storage, failed edits can retry against the original version',async()=>{
  const {data,repo,actions}=fixture()
  const save=(appearance=defaults)=>actions.commit(data,'book',book,{title:book.title,place:{...book.place,appearance}},[])
  await save({...defaults})
  expect(repo.put).not.toHaveBeenCalled()
  const changed=finishBook(defaults,'ember')
  repo.put.mockRejectedValueOnce(Error('busy'))
  await expect(save(changed)).rejects.toThrow('busy')
  expect(book.place.appearance).toEqual(defaults)
  await save(changed)
  expect(repo.put).toHaveBeenCalledTimes(2)
  expect(repo.put.mock.calls[0]).toEqual(repo.put.mock.calls[1])
  expect(repo.put.mock.calls[1][0]).toMatchObject({id:book.id,etag:book.etag,place:{appearance:changed}})
})

test.each(contract)('page contract for $target', ({target, parent, link}) => {
  const {data} = fixture()
  const create = () => checkPageOwner(data, book.id, target)
  if (parent) expect(create).not.toThrow()
  else expect(create).toThrow()
  const toggle = () => togglePageLink(data.pages[0], target, data.pages)
  if (link) expect(toggle()).toEqual([target])
  else expect(toggle).toThrow()
})

test('an existing link to a deleted page can be removed', () => {
  expect(togglePageLink({...page('self'), links:['deleted']}, 'deleted', [])).toEqual([])
})

test('a repeated create is accepted only for the original title and parent', () => {
  expect(existingCreation([book], {...book,etag:'other'})).toBe(book)
  expect(() => existingCreation([book], {...book,title:'Different'})).toThrow()
  expect(() => existingCreation([book], {...book,place:{...book.place,parent:'other'}})).toThrow()
})

test('converting a book preserves page ownership and locks its volume to the group', () => {
  const {data} = fixture()
  const edited = {...book,title:'Edited',place:{...book.place,appearance:{...defaults,form:'volumes' as const}}}
  const {group,volume} = splitCollection(edited,'group','volume-etag')
  expect(volume).toMatchObject({id:book.id,title:'Edited',place:{parent:group.id,volumeNumber:1,appearance:{form:'volume'}}})
  expect(group.place.parent).toBe('shelf')
  data.books = [group, volume, {...group,id:'another'}]
  expect(() => checkPageOwner(data,volume.id,'sameBook')).not.toThrow()
  expect(() => checkPlacement(data,'book',volume.place,volume)).not.toThrow()
  expect(() => checkPlacement(data,'book',{...volume.place,parent:'another'},volume)).toThrow()
  expect(() => checkPlacement(data,'book',book.place,group)).toThrow()
})

test('only live books prevent removal of a shelf and new moves need a destination', () => {
  const {data} = fixture()
  data.shelves = [{...book,id:'shelf',place:{parent:'case',order:'8'}}]
  expect(() => removeContainer(data,'shelf','shelf')).toThrow()
  data.books = [{...book,place:{...book.place,trashedPages:{}}}]
  data.shelves = removeContainer(data,'shelf','shelf')
  expect(data.shelves).toEqual([])
  expect(() => checkPlacement(data,'book',book.place)).toThrow()
  expect(() => removeContainer(data,'book',book.id)).toThrow()
})

test('trash preserves the page snapshot, flags offline edits and restores to a new shelf', async () => {
  const {actions, data} = fixture()
  const discarded = await actions.discardBook(book)
  expect(discarded.place.trashedPages).toEqual({self:1,sameBook:1})
  data.books = [discarded]
  expect(() => checkPageOwner(data,book.id)).toThrow()
  expect(visibleCatalog(data).changedInTrash).toEqual([])
  data.pages[0].revision++
  const visible = visibleCatalog(data)
  expect(visible.changedInTrash).toEqual([book.id])
  expect(visible.pages.map(p => p.id)).toEqual(['otherBook'])
  expect(data.pages).toHaveLength(3)
  const restored = await actions.restoreBook(discarded,'destination')
  expect(restored.place).toEqual({...book.place, parent:'destination'})
})

test('retrying cabinet creation uses the same IDs for both shelves', async () => {
  const {data, repo, actions} = fixture()
  const ids = actions.creationIds()
  const create = () => actions.commit(data,'case',undefined,{title:'Case',place:{parent:null,order:'8'}},ids)
  const put = repo.put.getMockImplementation()!
  repo.put.mockImplementationOnce(put).mockImplementationOnce(put).mockRejectedValueOnce(Error('interrupted'))
  await expect(create()).rejects.toThrow('interrupted')
  await create()
  expect(repo.put.mock.calls.map(([row]) => 'createId' in row && row.createId)).toEqual([...ids,...ids])
  expect(repo.put.mock.calls[5][0].place).toEqual({parent:ids[0],order:'b'})
})

test('a collection starts with a volume and cannot own pages directly', async () => {
  const {actions, data, repo} = fixture()
  const place = {...book.place, appearance:{...defaults,form:'volumes' as const}}
  const group = await actions.commit(data,'book',undefined,{title:'Set',place},actions.creationIds())
  data.books = [group!]
  expect(() => checkPageOwner(data,group!.id)).toThrow()
  expect(repo.put.mock.calls[1][0].place).toMatchObject({parent:group!.id,volumeNumber:1,appearance:{form:'volume'}})
})

test('move ignores unchanged positions and undo uses the returned version', async () => {
  const {actions, data, repo} = fixture()
  expect(await actions.move(data,'book',book,{parent:'shelf',before:''})).toBeNull()
  expect(repo.put).not.toHaveBeenCalled()
  const saved = await actions.move(data,'book',book,{parent:'new',before:''})
  await actions.undoMove('book',book,book.place,saved!.etag)
  expect(repo.put.mock.calls[1][0]).toMatchObject({etag:'v2',place:book.place})
})

test('recovering a draft creates a complete page in one write', async () => {
  const {actions,repo} = fixture()
  await actions.copyDraft(book.id,{title:'Draft',body:'**text**'})
  expect(repo.newPage).toHaveBeenCalledWith({book:book.id,title:'Draft (копия)',body:'**text**'})
})

test('opening from a page or book resolves the same volume and collection',()=>{
  const {data}=fixture()
  const {group,volume}=splitCollection({...book,place:{...book.place,appearance:{...defaults,form:'volumes'}}},'group','v2')
  data.books=[group,volume]
  const target={book:volume.id,group:group.id,id:'self'}
  expect(readingTarget(data,volume.id,'self')).toEqual(target)
  expect(readingTarget(data,undefined,'self')).toEqual(target)
  expect(readingTarget(data,group.id)).toEqual({book:'',group:group.id,id:undefined})
  expect(restoreOptions(data,volume).parent).toBe(group.id)
  data.books=[]
  expect(restoreOptions(data,volume).parent).toBeUndefined()
  expect(()=>readingTarget(data,undefined,'self')).toThrow()
})

test('book opening respects chronological pages and grimoire sections',()=>{
  const {data}=fixture()
  data.pages=[{...page('a'),parentId:'b'},page('b')]
  expect(readingTarget(data,book.id).id).toBe('b')
  data.books=[{...book,place:{...book.place,appearance:{...defaults,form:'book'}}}]
  expect(readingTarget(data,book.id).id).toBe('a')
})

test('undo and Trash reject an orphaned shelf as a restore destination',()=>{
  const {data}=fixture()
  data.shelves=[{...book,id:'shelf',place:{parent:'case',order:'8'}}]
  expect(restoreOptions(data,book).parent).toBeUndefined()
  data.cases=[{...book,id:'case',place:{parent:null,order:'8'}}]
  expect(restoreOptions(data,book).parent).toBe('shelf')
})
