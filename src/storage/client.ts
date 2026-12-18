import {invoke} from '@tauri-apps/api/core'
import type {LibraryRepository} from '../application/ports'

type Method = keyof LibraryRepository
type Response<K extends Method> = Awaited<ReturnType<LibraryRepository[K]>>
const commands:Partial<Record<Method,string>> = {put:'furniture', remove:'furniture', deletePage:'delete'}
// Keep the legacy command names and untyped IPC responses inside the adapter.
export function storageClient(desktop:boolean):LibraryRepository {
  async function call<K extends Method>(method:K, ...params:Parameters<LibraryRepository[K]>):Promise<Response<K>> {
    const op = commands[method] ?? method
    const args = method === 'remove' ? {...params[0],remove:true} : params[0] ?? {}
    const result = desktop
      ? await invoke('library', {op, args})
      : await (await import('./browser')).browserLibrary(op, args)
    return result as Response<K>
  }
  return {
    list:() => call('list'),
    put:item => call('put', item),
    remove:item => call('remove', item),
    newPage:page => call('newPage', page),
    open:page => call('open', page),
    save:page => call('save', page),
    history:page => call('history', page),
    toggleLink:link => call('toggleLink', link),
    deletePage:page => call('deletePage', page),
    undelete:page => call('undelete', page),
    attach:image => call('attach', image),
    image:image => call('image', image),
    status:() => call('status'),
    connect:credentials => call('connect', credentials),
    sync:credentials => call('sync', credentials),
    enableEncryption:credentials => call('enableEncryption', credentials),
    newKey:() => call('newKey'),
    conflict:file => call('conflict', file),
    resolve:resolution => call('resolve', resolution),
    remoteHistory:page => call('remoteHistory', page),
    remoteVersion:version => call('remoteVersion', version)
  }
}
