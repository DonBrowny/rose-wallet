import type { ImageReadErrorCode } from '@/types/read-image'

/** An image could not be read. Not that it has no text: that is a read with no lines. */
export class ImageReadError extends Error {
  readonly code: ImageReadErrorCode

  constructor(code: ImageReadErrorCode, message: string) {
    super(message)
    this.name = 'ImageReadError'
    this.code = code
  }
}
