import type { StatementCell } from '@/utils/statement/types'

export type StatementHashAlgorithm = 'SHA1' | 'SHA256' | 'SHA384' | 'SHA512'

/**
 * Crypto primitives the caller provides: Node's `crypto` for the local command and
 * specs, `react-native-quick-crypto` in the app. Each may return a promise, so a native
 * implementation can run off the JS thread.
 */
export interface StatementCrypto {
  hash(algorithm: StatementHashAlgorithm, data: Uint8Array): Uint8Array | Promise<Uint8Array>
  /**
   * The ECMA-376 password hash: H0 = hash(salt + password), then for i from 0 to
   * spinCount - 1, H = hash(i as 4 bytes little-endian + H). `password` is UTF-16LE.
   * `spinHashWith` builds one from `hash`.
   */
  spinHash(
    algorithm: StatementHashAlgorithm,
    salt: Uint8Array,
    password: Uint8Array,
    spinCount: number
  ): Uint8Array | Promise<Uint8Array>
  /** AES-CBC decryption without padding; the key length picks AES-128, -192 or -256. */
  aesCbcDecrypt(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Uint8Array | Promise<Uint8Array>
}

export interface ReadStatementSheetOptions {
  /** Only used when the file is password-protected. Never kept. */
  password?: string
  crypto: StatementCrypto
  /** Sheet index in the workbook. Default 0. */
  sheet?: number
}

export type StatementFileErrorCode =
  /** The file is password-protected and no password was given. */
  | 'password-required'
  | 'wrong-password'
  /** Encrypted with a scheme other than ECMA-376 Agile (Standard, RC4 .xls): the user removes the password. */
  | 'unsupported-encryption'
  /** Not a spreadsheet SheetJS can read, or the sheet does not exist. */
  | 'unreadable'

export interface StatementFileError {
  code: StatementFileErrorCode
  message: string
}

export type ReadStatementSheetResult =
  | { ok: true; rows: StatementCell[][]; sheetNames: string[] }
  | { ok: false; error: StatementFileError }
