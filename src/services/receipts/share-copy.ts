import type { Receipt } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { fetchExpenseById } from '@/services/database/transactions-repository'
import type { ReceiptShareCopy } from '@/types/receipt-store'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { receiptFileName } from '@/utils/receipt/receipt-file-name'
import { Directory, File, Paths } from 'expo-file-system'
import crypto from 'react-native-quick-crypto'
import { receiptFileAddress } from './receipt-files'
import { readReceipt } from './receipts'
import { openSealedToFile } from './sealed-files'

/** In the app's cache, which only the share sheet's FileProvider opens to another app. */
export const SHARED_RECEIPTS_FOLDER = 'shared-receipts'

function folder(): Directory {
  return new Directory(Paths.cache, SHARED_RECEIPTS_FOLDER)
}

/** Deletes the plain copies that were made for sharing. */
export function removeShareCopies(): void {
  if (folder().exists) folder().delete()
}

/** The folders of the copies that are being made: each has one of its own. */
const inTheMaking = new Set<string>()

/** Those of earlier shares. One that is made at the same moment is somebody's too. */
function removeEarlierCopies(): void {
  if (!folder().exists) return
  for (const copy of folder().list()) {
    const name = copy.uri.replace(/\/$/, '').split('/').pop() as string
    if (!inTheMaking.has(name)) copy.delete()
  }
}

/**
 * A plain copy of a receipt, for Android's share sheet. The app it goes to may read it late, so it stays: until the next
 * one is made, or until the app starts again. Two at once both get theirs. Throws a ReceiptReadError.
 */
export function makeShareCopy(db: AppDb, id: number): Promise<ReceiptShareCopy> {
  return readReceipt(db, id, async (receipt) => {
    removeEarlierCopies()
    const own = crypto.randomBytes(8).toString('hex')
    inTheMaking.add(own)
    try {
      const name = await nameOf(db, receipt)
      const { uri } = new File(folder(), own, name)
      await openSealedToFile(receiptFileAddress(receipt.file), uri)
      return { uri, name, mimeType: receipt.kind === 'pdf' ? 'application/pdf' : 'image/jpeg' }
    } finally {
      inTheMaking.delete(own)
    }
  })
}

async function nameOf(db: AppDb, { kind, name, transactionId }: Receipt): Promise<string> {
  const expense = await fetchExpenseById(db, transactionId)
  return receiptFileName({
    kind,
    ownName: name === null ? null : tryDecryptText(name),
    merchantName: expense?.merchantName ?? null,
    date: expense?.occurredAt ?? null,
  })
}
