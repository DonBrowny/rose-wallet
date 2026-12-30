// Dev only: receipts for many expenses at once, for a flow that starts from a seed. A seed can't hold a receipt: it is
// encrypted with a secret that is made on the phone. So the phone's own keep a made-up bill, as if it had been chosen.
// Never import it from app code.
import { FRONT } from '@/gallery/sample-receipts'
import { getDrizzleDb } from '@/services/database/db'
import { createReceiptCopy } from '@/services/receipts/receipt-copies'
import { keepStoredReceipt } from '@/services/receipts/receipts'
import { storeReceipt } from '@/services/receipts/store-receipt'
import type { ReceiptImage } from '@/types/receipt'
import { File, Paths } from 'expo-file-system'

/** "2:3,5,101-400" is three for expense 2, one for 5, and one for each from 101 to 400. */
export function expensesToGive(of: string): number[] {
  return of.split(',').flatMap((part) => {
    const [, from, to = from, count = '1'] = /^(\d+)(?:-(\d+))?(?::([1-5]))?$/.exec(part) ?? []
    if (!from || Number(to) < Number(from)) throw new Error(`Not a list of expenses: "${part}"`)
    const ids = Array.from({ length: Number(to) - Number(from) + 1 }, (_, index) => Number(from) + index)
    return ids.flatMap((id) => Array.from({ length: Number(count) }, () => id))
  })
}

/** Keeps the bill with each of them, one after the other. Resolves to how many are kept. */
export async function makeReceipts(ids: readonly number[]): Promise<number> {
  // Metro has the picture. The small one when there are many.
  const { uri } = ids.length > 20 ? (FRONT.receipt.image as ReceiptImage) : pageOf(FRONT.paper)
  const downloaded = await File.downloadFileAsync(uri, new File(Paths.cache, 'made-up-bill.jpg'), { idempotent: true })
  try {
    const bytes = await downloaded.bytes()
    let kept = 0
    for (const [index, id] of ids.entries()) {
      const copy = createReceiptCopy(`made-up-${index}`)
      await copy.write(bytes)
      const stored = await storeReceipt({ uri: copy.uri, kind: 'photo', size: bytes.length })
      const result = await keepStoredReceipt(getDrizzleDb(), id, stored)
      if (result.status === 'refused') throw new Error(`Expense ${id}: ${result.reason}`)
      kept += 1
    }
    return kept
  } finally {
    downloaded.delete()
  }
}

function pageOf(paper: typeof FRONT.paper): { uri: string } {
  const uri = paper.status === 'ready' ? paper.pages[0].uri : undefined
  if (!uri) throw new Error('The bill has no picture')
  return { uri }
}
