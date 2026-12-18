import type {Entry} from '../domain/catalog'
import type {Draft, PageRepository} from './ports'

// The UI owns debouncing and lifecycle events. This queue owns write order
// and keeps a failed draft available for retry or recovery.
export class DraftQueue {
  current:Entry|null = null
  pending:Draft|null = null
  failure = ''
  private job:Promise<void>|null = null

  constructor(private readonly pages:Pick<PageRepository,'save'>) {}

  get saving() { return this.job !== null }
  get unsaved() { return !!(this.failure || this.pending || this.saving) }

  get value():Draft {
    return this.pending ?? {title:this.current?.meta.title ?? '',body:this.current?.body ?? ''}
  }

  edit(change:Partial<Draft>) {
    if(!this.current)throw Error('Выберите страницу')
    this.pending={...this.value,...change}
    if(change.body!==undefined)this.failure=''
  }

  select(entry:Entry|null) {
    this.current = entry
    this.pending = null
    this.failure = ''
  }

  async flush(onSaved:(entry:Entry)=>void) {
    while (this.job) await this.job
    if (this.failure) throw Error(this.failure)
    if (!this.pending || !this.current) return
    this.job = this.drain(onSaved)
    try { await this.job } finally { this.job = null }
  }

  private async drain(onSaved:(entry:Entry)=>void) {
    while (this.pending && this.current) {
      const draft = this.pending
      const previous = this.current
      const saved = await this.pages.save({id:previous.meta.id, etag:previous.etag, ...draft})
      if (previous !== this.current) return
      this.current = saved
      if (this.pending === draft) this.pending = null
      if (this.failure) throw Error(this.failure)
      onSaved(saved)
    }
  }
}
