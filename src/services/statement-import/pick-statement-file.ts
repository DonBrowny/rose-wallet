import { isStatementFileName } from '@/utils/statement-file/is-statement-file-name'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'

/** Excel and CSV, as document providers report them. */
export const STATEMENT_MIME_TYPES = [
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
]

export interface PickedStatementFile {
  uri: string
  name: string
}

export type PickStatementFileResult =
  | { kind: 'picked'; file: PickedStatementFile }
  | { kind: 'cancelled' }
  /** Picked from all files, but the name is not an Excel or CSV file. */
  | { kind: 'not-a-statement'; name: string }

export interface PickStatementFileOptions {
  /**
   * Offer every file instead of the Excel and CSV types, for providers that report a
   * statement as application/octet-stream. The extension is checked instead.
   */
  anyType?: boolean
}

/**
 * Let the user pick a statement. The file is not copied: on Android the picker returns
 * the provider's content:// URI, read once with readStatementFile.
 */
export async function pickStatementFile(options: PickStatementFileOptions = {}): Promise<PickStatementFileResult> {
  const result = await DocumentPicker.getDocumentAsync({
    type: options.anyType ? '*/*' : STATEMENT_MIME_TYPES,
    copyToCacheDirectory: false,
    multiple: false,
  })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return { kind: 'cancelled' }
  if (options.anyType && !isStatementFileName(asset.name)) return { kind: 'not-a-statement', name: asset.name }
  return { kind: 'picked', file: { uri: asset.uri, name: asset.name } }
}

/** The picked file's bytes, read through the content resolver. Nothing is written. */
export async function readStatementFile(file: PickedStatementFile): Promise<Uint8Array> {
  return new File(file.uri).bytes()
}
