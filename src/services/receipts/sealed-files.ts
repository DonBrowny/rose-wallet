import { deriveKey, requireEncryptionSecret } from '@/utils/crypto/secure-text'
import { nativeSealedFiles, type RoseSealedFiles } from './rose-sealed-files'

/**
 * LOST: the file is gone, or it can never be opened: it was cut short or changed, or sealed with another secret.
 * NO_SPACE: what comes out of it, or the sealed file, could not be written. FAILED: everything else, as too little
 * memory. That one can work the next time.
 */
export type SealedFileErrorCode = 'LOST' | 'NO_SPACE' | 'FAILED'

export class SealedFileError extends Error {
  readonly code: SealedFileErrorCode

  constructor(code: SealedFileErrorCode, message: string) {
    super(message)
    this.name = 'SealedFileError'
    this.code = code
  }
}

const isNamed = (code: string | undefined): code is SealedFileErrorCode => code === 'LOST' || code === 'NO_SPACE'

/** The key is made from the app's secret, as for message text (secure-text.ts). It is in no error and no log. */
async function withKey<T>(work: (files: RoseSealedFiles, key: Uint8Array) => Promise<T>): Promise<T> {
  const files = nativeSealedFiles()
  if (!files) throw new SealedFileError('FAILED', 'This build cannot keep receipts')
  try {
    return await work(files, new Uint8Array(deriveKey(requireEncryptionSecret())))
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    throw new SealedFileError(isNamed(code) ? code : 'FAILED', message ?? 'No reason was given')
  }
}

// A file is encrypted in pieces of 1 MB on the native side (modules/rose-sealed-files, where the format is written down):
// one of 50 MB passes neither through JavaScript nor through memory as a whole. Each of these does all of it or throws a
// SealedFileError, and then nothing is left at the place it writes to. Nothing may be there before.

/** Encrypts a file into another one. When this resolves, that one is on the phone's storage, also if the phone dies. */
export function sealFile(from: string, to: string): Promise<void> {
  return withKey((files, key) => files.sealFile(from, to, key))
}

/** The same, for something small that is in memory only. */
export function sealBytes(bytes: Uint8Array, to: string): Promise<void> {
  return withKey((files, key) => files.sealBytes(new Uint8Array(bytes), to, key))
}

/** Decrypts a file into a plain one. Whoever asks for it deletes it. */
export function openSealedToFile(from: string, to: string): Promise<void> {
  return withKey((files, key) => files.openToFile(from, to, key))
}

/** Decrypts a small file in memory, as base64. No plain copy is written. */
export function openSealed(from: string): Promise<string> {
  return withKey((files, key) => files.openInMemory(from, key))
}

/**
 * Those of the files that are not there. One that the phone can't look at just now is not among them: what goes by this
 * deletes nothing because of a failure that passes. None in a build that can't tell.
 */
export async function missingFiles(paths: string[]): Promise<string[]> {
  return paths.length > 0 ? ((await nativeSealedFiles()?.missing(paths)) ?? []) : []
}
