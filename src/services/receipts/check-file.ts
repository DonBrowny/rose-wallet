import type { CheckedFile, IncomingFile } from '@/types/receipt-file'
import { MAX_RECEIPT_BYTES } from '@/utils/receipt/receipt-limits'
import { withCamera } from './rose-camera'

/**
 * Whether Rose can keep a photo or a chosen file, by its bytes and not by what the other app says of it. Resolves to a
 * plain copy in the folder of copies: move it or delete it, the next start of the app deletes it. A photo is in that
 * folder already and is not copied again. Rejects with a ReceiptFileError that says why not, and then no copy is left.
 *
 * It does not open a PDF: whether that one needs a password or is damaged is for the module that draws it.
 */
export function checkFile({ uri }: IncomingFile, maxBytes = MAX_RECEIPT_BYTES): Promise<CheckedFile> {
  return withCamera('UNREADABLE', (camera) => camera.bringIn(uri, maxBytes))
}
