import type { PdfErrorCode } from '@/types/pdf'

/** A PDF could not be opened, or a page of it not drawn. */
export class PdfError extends Error {
  readonly code: PdfErrorCode

  constructor(code: PdfErrorCode, message: string) {
    super(message)
    this.name = 'PdfError'
    this.code = code
  }
}
