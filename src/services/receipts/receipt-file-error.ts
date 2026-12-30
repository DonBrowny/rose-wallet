import type { ReceiptFileErrorCode } from '@/types/receipt-file'

/** A photo could not be taken, or a file can't be kept. */
export class ReceiptFileError extends Error {
  readonly code: ReceiptFileErrorCode

  constructor(code: ReceiptFileErrorCode, message: string) {
    super(message)
    this.name = 'ReceiptFileError'
    this.code = code
  }
}
