// Dev only: see read-image-file.ts.
import * as DocumentPicker from 'expo-document-picker'
import { withOwnCopy } from './read-image-file'

/** Has the user pick a file, and gives the work a copy of it in the app's own files. Null when none was picked. */
export async function pickAnd<T>(work: (uri: string) => Promise<T>): Promise<T | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false })
  return picked.canceled ? null : withOwnCopy(picked.assets[0].uri, work)
}
