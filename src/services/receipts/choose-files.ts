import type { ChosenFiles } from '@/types/receipt-file'
import * as DocumentPicker from 'expo-document-picker'
import { ReceiptFileError } from './receipt-file-error'

/** What the picker offers. An app can name any type for a file, so checkFile() goes by the bytes. */
const OFFERED_TYPES = ['image/*', 'application/pdf']

/**
 * Has the user choose images and PDFs in Android's file picker, several at once. `room` is how many still fit: the first
 * ones in the picker's order are taken. A file that is listed twice counts once. Nothing is copied: give each file to
 * checkFile() soon, because the right to read it ends with Rose's window.
 */
export async function chooseFiles(room: number): Promise<ChosenFiles> {
  const picked = await pick()
  const files = [...new Map(picked.map((asset) => [asset.uri, asset])).values()]
  return {
    files: files.slice(0, room).map(({ uri, name, size }) => ({ uri, name, size })),
    leftOut: Math.max(0, files.length - room),
  }
}

async function pick(): Promise<DocumentPicker.DocumentPickerAsset[]> {
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: OFFERED_TYPES,
      multiple: true,
      copyToCacheDirectory: false,
    })
    return picked.assets ?? []
  } catch (error) {
    const { code, message } = error as { code?: string; message: string }
    // The second tap of a double tap: the first one has the picker.
    if (code === 'ERR_PICKING_IN_PROGRESS') return []
    // The other app does not say what was chosen: the file went away in the meantime.
    throw new ReceiptFileError('UNREADABLE', message)
  }
}
