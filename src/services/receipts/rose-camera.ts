import type { CheckedFile, ReceiptFileErrorCode } from '@/types/receipt-file'
import { requireOptionalNativeModule } from 'expo'
import { ReceiptFileError } from './receipt-file-error'

interface RoseCamera {
  hasCamera: () => boolean
  takePhoto: () => Promise<string | null>
  takeWaitingPhoto: () => Promise<string | null>
  bringIn: (uri: string, maxBytes: number) => Promise<CheckedFile>
}

const CODES: readonly string[] = [
  'NO_CAMERA_APP',
  'TOO_LARGE',
  'NOT_IMAGE_OR_PDF',
  'UNREADABLE',
  'NO_SPACE',
  'FORBIDDEN_ADDRESS',
] satisfies ReceiptFileErrorCode[]

/** Android only, and only in a build made since #252. */
export function nativeCamera(): RoseCamera | null {
  return requireOptionalNativeModule<RoseCamera>('RoseCamera')
}

/** Has the native module (modules/rose-camera) do it. Any failure has a name: `otherwise`, when Kotlin gave it none. */
export async function withCamera<T>(
  otherwise: ReceiptFileErrorCode,
  work: (camera: RoseCamera) => Promise<T>
): Promise<T> {
  const camera = nativeCamera()
  if (!camera) throw new ReceiptFileError(otherwise, 'This build cannot take in receipts')
  try {
    return await work(camera)
  } catch (error) {
    const { code = '', message = 'No reason was given' } = error as { code?: string; message?: string }
    if (CODES.includes(code)) throw new ReceiptFileError(code as ReceiptFileErrorCode, message)
    // What the user is told is the nearest thing to it. This is for whoever looks for the cause.
    console.warn('The camera module failed without a name for it', code, message)
    throw new ReceiptFileError(otherwise, message)
  }
}
