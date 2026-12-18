import {visibleCatalog,type Catalog,type Meta} from '../domain/catalog'
import type {LibraryRepository,LinkStatus} from './ports'

type Snapshot = {catalog:Catalog|null; status:LinkStatus|null; changed:boolean}

// All spaces observe one snapshot. A read started before a local write
// must never replace newer page metadata or clear the pending indicator.
export function libraryState(repo:Pick<LibraryRepository,'list'|'status'>, notify:()=>void){
  let snapshot:Snapshot={catalog:null,status:null,changed:false}
  const listeners=new Set<()=>void>()
  let revision=0, catalogRead=0, statusRead=0
  function publish(update:Partial<Snapshot>){
    snapshot={...snapshot,...update}
    for(const listener of listeners)listener()
  }
  async function record<T>(write:Promise<T>, page?:(result:T)=>Meta){
    const result=await write
    revision++
    const {catalog}=snapshot
    if(page && catalog){
      const meta=page(result)
      const pages=catalog.pages.some(p=>p.id===meta.id)
        ? catalog.pages.map(p=>p.id===meta.id?meta:p)
        : [...catalog.pages,meta]
      publish({catalog:{...catalog,pages},changed:true})
    }else if(!snapshot.changed)publish({changed:true})
    notify()
    return result
  }
  return {
    record,
    snapshot:()=>snapshot,
    subscribe(fn:()=>void){
      listeners.add(fn)
      return ()=>{listeners.delete(fn)}
    },
    async list(accept:()=>boolean=()=>true):Promise<Catalog>{
      const read=++catalogRead
      let initial, catalog
      do {
        initial=revision
        catalog=visibleCatalog(await repo.list())
      } while(initial!==revision)
      if(read===catalogRead&&accept())publish({catalog})
      return catalog
    },
    async status(){
      const read=++statusRead, initial=revision
      const status=await repo.status()
      if(read===statusRead)publish({status,changed:initial!==revision})
      return status
    }
  }
}
