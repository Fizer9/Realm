import {build} from 'vite'
import {test, expect} from './fixture'
import contract from '../page-contract.json' with {type:'json'}
import {defaults} from '../../src/domain/collection'
import type {browserLibrary} from '../../src/storage/browser'

// Exercise the real IndexedDB transaction, even when the site is served
// from dist. Keep the adapter test entry out of the production bundle.
test('IndexedDB enforces the shared page contract', async ({page}) => {
  const builds = await build({
    configFile:false, logLevel:'error',
    build:{write:false,lib:{entry:'src/storage/browser.ts',name:'RealmTest',formats:['iife']}}
  })
  const bundle = Array.isArray(builds) ? builds[0] : builds
  if (!('output' in bundle)) throw Error('Expected a browser bundle')
  await page.goto('/')
  await page.addScriptTag({content:bundle.output[0].code})
  const result = await page.evaluate(async ({appearance,cases}) => {
    const run = (window as unknown as {RealmTest:{browserLibrary:typeof browserLibrary}}).RealmTest.browserLibrary
    const put = async (kind:string,parent:string|null,title:string) => {
      const place = {parent, order:'8', ...(kind==='case'?{theme:'walnut'}:kind==='book'?{appearance}:{})}
      const item = await run('furniture',{kind,title,place}) as {id:string}
      return item.id
    }
    const cabinet = await put('case',null,'Cabinet')
    const shelf = await put('shelf',cabinet,'Shelf')
    const book = await put('book',shelf,'Book')
    const other = await put('book',shelf,'Other')
    const create = async (owner:string) => (await run('newPage',{book:owner,title:'Page'}) as {id:string}).id
    const version = async (id:string) => ({id,etag:(await run('open',{id}) as {etag:string}).etag})
    const targets:Record<string,string> = {
      self:await create(book), sameBook:await create(book), otherBook:await create(other),
      deleted:await create(book), missing:crypto.randomUUID()
    }
    await run('delete',await version(targets.deleted))
    const rows = []
    for (const {target} of cases) {
      const id = targets[target]
      const parent = await run('newPage',{book,title:'Child',parent:id})
        .then(child => (child as {parentId:string}).parentId === id, () => false)
      const link = await run('toggleLink',{...await version(targets.self),target:id})
        .then(() => true, () => false)
      rows.push({target,parent,link})
    }
    return rows
  },{appearance:defaults,cases:contract})
  expect(result).toEqual(contract)
})
