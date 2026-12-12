import type { StatementCell } from '@/utils/statement/types'
import * as XLSX from 'xlsx'
import { toUint8Array } from './bytes'
import { decodeUtf8 } from './decode-utf8'
import { decryptAgilePackage, isAgileEncryptionInfo } from './decrypt-agile-package'
import type { ReadStatementSheetOptions, ReadStatementSheetResult, StatementFileError } from './types'

// SheetJS types CFB as `any`; this is the part used here
interface CfbEntry {
  content?: ArrayLike<number>
}
interface CfbContainer {
  FullPaths: string[]
}
interface CfbApi {
  read(data: Uint8Array, options: { type: 'array' }): CfbContainer
  find(container: CfbContainer, path: string): CfbEntry | null
}
const CFB = XLSX.CFB as CfbApi

// Compound File Binary signature: .xls (BIFF8) and encrypted .xlsx both start with it
const CFB_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
// Zip local file header: .xlsx, whatever the file is named
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04]
// Bytes looked at for NULs, which text in UTF-8 never has and binary formats do
const TEXT_SNIFF_LENGTH = 4096

/**
 * Read one sheet of a statement file into rows, ready for detectTemplate and
 * parseStatementRows. The kind of file is told from its bytes, not its name: .xls
 * (BIFF8), .xlsx, an .xlsx named .xls, CSV, and .xls files that are really HTML or
 * TSV text all read the same way. A password-protected .xlsx (ECMA-376 Agile) is
 * decrypted with the password and the caller's crypto.
 *
 * Values are read as they are written (`raw`): SheetJS would otherwise guess types in
 * text formats, swapping day and month in some dates and rounding 16-digit refs.
 *
 * Nothing is kept: no file, no password, no decrypted bytes after it returns.
 */
export async function readStatementSheet(
  bytes: Uint8Array,
  options: ReadStatementSheetOptions
): Promise<ReadStatementSheetResult> {
  if (bytes.length === 0) return failure('unreadable', 'The file is empty')

  let data = bytes
  const encrypted = isCfb(bytes) ? encryptedStreams(bytes) : null
  if (encrypted) {
    // Checked before asking for a password: a password would not help
    if (!isAgileEncryptionInfo(encrypted.info)) {
      return failure('unsupported-encryption', 'This kind of password protection is not supported')
    }
    if (!options.password) return failure('password-required', 'The file is password-protected')
    const decrypted = await decryptAgilePackage(encrypted.info, encrypted.package, options.password, options.crypto)
    if (!decrypted.ok) return { ok: false, error: decrypted.error }
    data = decrypted.bytes
  }

  // SheetJS reads text handed over as bytes as Latin-1, which garbles "É" and "₹": decode UTF-8 first
  const text = looksLikeText(data) ? decodeUtf8(data) : null
  const readOptions: XLSX.ParsingOptions = { cellDates: true, raw: true, dense: true }

  let workbook: XLSX.WorkBook
  try {
    workbook =
      text === null
        ? XLSX.read(data, { ...readOptions, type: 'array' })
        : XLSX.read(text, { ...readOptions, type: 'string' })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    // Encrypted .xls (RC4 or XOR) and other schemes SheetJS recognizes but does not decrypt
    if (/password|encrypt/i.test(message)) return failure('unsupported-encryption', message)
    return failure('unreadable', message)
  }

  const sheetName = workbook.SheetNames[options.sheet ?? 0]
  const sheet = sheetName === undefined ? undefined : workbook.Sheets[sheetName]
  if (!sheet) return failure('unreadable', `The file has no sheet ${options.sheet ?? 0}`)

  const rows = XLSX.utils.sheet_to_json<StatementCell[]>(sheet, { header: 1, defval: null, raw: true })
  return { ok: true, rows, sheetNames: workbook.SheetNames }
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte)
}

function isCfb(bytes: Uint8Array): boolean {
  return startsWith(bytes, CFB_SIGNATURE)
}

/**
 * CSV, TSV or HTML in UTF-8 (or ASCII): not a container, no UTF-16 byte-order mark (left
 * to SheetJS), and no NUL bytes near the start.
 */
function looksLikeText(bytes: Uint8Array): boolean {
  if (isCfb(bytes) || startsWith(bytes, ZIP_SIGNATURE)) return false
  if (startsWith(bytes, [0xff, 0xfe]) || startsWith(bytes, [0xfe, 0xff])) return false
  return !bytes.subarray(0, TEXT_SNIFF_LENGTH).includes(0)
}

/** The encryption streams of an encrypted OOXML container, or null for any other CFB file (.xls). */
function encryptedStreams(bytes: Uint8Array): { info: Uint8Array; package: Uint8Array } | null {
  let container: CfbContainer
  try {
    container = CFB.read(bytes, { type: 'array' })
  } catch {
    return null
  }
  const info = CFB.find(container, 'EncryptionInfo')?.content
  const encryptedPackage = CFB.find(container, 'EncryptedPackage')?.content
  if (!info || !encryptedPackage) return null
  return { info: toUint8Array(info), package: toUint8Array(encryptedPackage) }
}

function failure(code: StatementFileError['code'], message: string): ReadStatementSheetResult {
  return { ok: false, error: { code, message } }
}
