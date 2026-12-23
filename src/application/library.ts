import {groups, rank, readingTarget, restoredPlacement, trashPlacement, type Catalog, type Entry} from '../domain/catalog'
import {ordered, type Item, type Kind, type Place} from '../domain/collection'
import {libraryState} from './libraryState'
import {newVolume,unchangedBook} from '../domain/appearance'
import {personalStyles,type StyleStore} from './personalStyles'
import type {CollectionRepository, Draft, LibraryRepository, PageRepository} from './ports'

export type Change = {title:string; place:Place; remove?:boolean}
export type Destination = {parent:string|null; before:string}

export function collectionActions(repo:CollectionRepository, nextId:()=>string) {
  function update(kind:Kind, item:Item, place:Place, etag=item.etag) {
    return repo.put({kind, id:item.id, title:item.title, etag, place})
  }

  return {
    // Keep these IDs for the lifetime of the dialog. A retry can resume
    // after a cabinet or collection was written but a child write failed.
    creationIds: () => [nextId(), nextId(), nextId()],

    async commit(data:Catalog, kind:Kind, item:Item|undefined, change:Change, ids:string[]) {
      const {title} = change
      const place = {...change.place}
      if (change.remove) {
        if (!item) throw Error('Выберите предмет')
        await repo.remove({kind, id:item.id, etag:item.etag, title, place})
        return null
      }
      if (!item) {
        place.order = rank(data, kind, place.parent, undefined, '', nextId())
      }
      if (item && kind==='book' && unchangedBook(item,title,place)) return item
      if (item) return repo.put({kind, id:item.id, etag:item.etag, title, place})
      const saved = await repo.put({kind, title, place, createId:ids[0]})
      if (kind === 'case') {
        for (const [index,order] of ['5','b'].entries()) {
          await repo.put({kind:'shelf', createId:ids[index+1], title:'', place:{parent:saved.id, order}})
        }
      } else if (kind === 'book' && place.appearance?.form === 'volumes') {
        await repo.put({kind:'book', createId:ids[1], title:'Том I', place:{
          parent:saved.id, order:'8', volumeNumber:1, appearance:newVolume(place.appearance)
        }})
      }
      return saved
    },

    async move(data:Catalog, kind:Kind, item:Item, target:Destination) {
      const {parent, before} = target
      const siblings = ordered(data[groups[kind]], item.place.parent)
      const next = siblings[siblings.findIndex(i => i.id === item.id)+1]?.id ?? ''
      if (before === item.id || (parent === item.place.parent && before === next)) return null
      const order = rank(data, kind, parent, item.id, before, nextId())
      return update(kind, item, {...item.place, parent, order})
    },

    undoMove: update,

    async discardBook(item:Item) {
      const latest = await repo.list()
      return update('book', item, trashPlacement(item, latest.pages))
    },

    restoreBook(item:Item, parent:string) {
      return update('book', item, restoredPlacement(item, parent))
    },

    async firstPage(catalog:Catalog, book:Item) {
      return catalog.pages.find(p => p.grimoireId === book.id) ?? repo.newPage({book:book.id, title:book.title})
    },

    copyDraft(book:string, draft:Draft) {
      return repo.newPage({book, title:(draft.title || 'Черновик')+' (копия)', body:draft.body})
    }
  }
}

export function createLibrary(repo:LibraryRepository, nextId:()=>string, styleStore:StyleStore, notify:()=>void=()=>{}) {
  const {list,status,snapshot,subscribe,record}=libraryState(repo,notify)
  const collection:CollectionRepository={
    list:repo.list,
    put:item=>record(repo.put(item)),
    remove:item=>record(repo.remove(item)),
    newPage:page=>record(repo.newPage(page),meta=>meta)
  }
  const metadata=(entry:Entry)=>({...entry.meta,words:entry.words})
  const save:PageRepository['save']=request=>record(repo.save(request),metadata)
  return {
    ...collectionActions(collection, nextId),
    styles:personalStyles(styleStore),
    list, snapshot, subscribe, newPage:collection.newPage, save, history:repo.history,
    toggleLink:(link:Parameters<PageRepository['toggleLink']>[0])=>record(repo.toggleLink(link),metadata),
    deletePage:(page:Parameters<PageRepository['deletePage']>[0])=>record(repo.deletePage(page)),
    undelete:(page:{id:string})=>record(repo.undelete(page)),
    attach:(image:{data:string})=>record(repo.attach(image)), image:repo.image,
    status, connect:repo.connect, sync:repo.sync, enableEncryption:repo.enableEncryption,
    newKey:repo.newKey, conflict:repo.conflict, resolve:(choice:Parameters<LibraryRepository['resolve']>[0])=>record(repo.resolve(choice)),
    remoteHistory:repo.remoteHistory, remoteVersion:repo.remoteVersion,

    async readBook(catalog:Catalog, preferredBook?:string, pageId?:string) {
      const {book,group,id}=readingTarget(catalog,preferredBook,pageId)
      return {book,group,entry:id ? await repo.open({id}) : null}
    },

    async restoreVersion(current:Entry|null, version:Entry) {
      if (!current || version.meta.id !== current.meta.id) throw Error('Выберите исходную страницу')
      return save({id:version.meta.id, etag:current.etag, title:version.meta.title, body:version.body})
    }
  }
}

export type Library = ReturnType<typeof createLibrary>
