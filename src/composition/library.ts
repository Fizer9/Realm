import {createLibrary} from '../application/library'
import {storageClient} from '../storage/client'
import {desktop} from '../system/windows'

export const library = createLibrary(
  storageClient(desktop()),
  () => crypto.randomUUID(),
  () => window.dispatchEvent(new Event('realm-library-change'))
)
