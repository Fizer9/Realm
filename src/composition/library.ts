import {createLibrary} from '../application/library'
import {storageClient} from '../storage/client'
import {desktop} from '../system/windows'
import {deviceStyleStore} from '../system/personalStyles'

export const library = createLibrary(
  storageClient(desktop()),
  () => crypto.randomUUID(),
  deviceStyleStore,
  () => window.dispatchEvent(new Event('realm-library-change'))
)
