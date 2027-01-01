// Dev only, like read-image-file.ts: what the screen rosewallet://dev/receipt-files does with a photo and with chosen
// files. Never import it from app code.
import { checkFile } from '@/services/receipts/check-file'
import { ReceiptFileError } from '@/services/receipts/receipt-file-error'
import type { IncomingFile } from '@/types/receipt-file'
import { File } from 'expo-file-system'
import { digest } from './keep-screenshot'

/** An address that a provider of Rose's own answers, as another app could name it. */
export const OWN_ADDRESS = 'content://com.rosewallet.app.receiptcopies/copies/photo'

/** What a flow reads: `pdf, 1234 bytes, 0a1b2c3d4e5f`, or the name of the refusal. Anything else is a bug, and is thrown. */
export async function lookAt(file: IncomingFile, maxBytes?: number): Promise<string> {
  try {
    const { uri, kind, size } = await checkFile(file, maxBytes)
    return `${kind}, ${size} bytes, ${digest(await new File(uri).bytes())}`
  } catch (error) {
    if (!(error instanceof ReceiptFileError)) throw error
    return error.code
  }
}
