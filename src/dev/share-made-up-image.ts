// Dev only: opens Android's own share drawer for one image, for the flow that picks Rose in it
// (.maestro/screens/share-drawer.yaml).
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'

/** A PNG of one pixel. */
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

export async function shareMadeUpImage(): Promise<void> {
  const file = new File(Paths.cache, 'made-up-receipt.png')
  file.create({ overwrite: true })
  file.write(PIXEL, { encoding: 'base64' })
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png' })
}
