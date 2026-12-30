import type { AppDb } from '@/services/database/app-db'
import type { IncomingFile } from '@/types/receipt-file'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { MAX_RECEIPT_BYTES } from '@/utils/receipt/receipt-limits'
import { keepReceipts } from './receipts'

/**
 * How long a file may keep the next one waiting. One on the phone is stored in a few seconds, whatever its size; one that
 * takes longer waits for a cloud app, and the others go on.
 */
export const NEXT_FILE_AFTER = 10 * 1000

let maxBytes = MAX_RECEIPT_BYTES

/** Lowers the limit of one file until the app starts again, for a flow (src/dev/receipt-limit-screen.tsx). */
export function setMaxReceiptBytes(bytes: number): void {
  maxBytes = bytes
}

/** When the next file may start: the files of all expenses have one queue. */
let turn: Promise<void> = Promise.resolve()

/** The files of an expense that are not stored yet, by its id. */
const underWay = new Map<number, Set<Promise<unknown>>>()

/**
 * Keeps files with an expense, each after the one before it, also after those of another expense: two copies side by side
 * can both fail on a phone that is nearly full. It goes on when the screen that asked is gone. It never rejects.
 */
export function addReceipts(
  db: AppDb,
  expenseId: number,
  files: readonly IncomingFile[],
  onResult: (result: KeepReceiptResult) => void | Promise<void>
): Promise<KeepReceiptResult[]> {
  return Promise.all(
    files.map(async (file) => {
      const [result] = await remembered(
        expenseId,
        inTurn(() => keepReceipts(db, expenseId, [file], { maxBytes }))
      )
      await onResult(result)
      return result
    })
  )
}

/** Resolves once every file that is being added to the expense now is stored, or refused. */
export async function whenReceiptsAreStored(expenseId: number): Promise<void> {
  await Promise.all(underWay.get(expenseId) ?? [])
}

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = turn.then(work)
  turn = turn.then(() => settledOrAfter(NEXT_FILE_AFTER, done))
  return done
}

function settledOrAfter(ms: number, work: Promise<unknown>): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    const go = () => {
      clearTimeout(timer)
      resolve()
    }
    work.then(go, go)
  })
}

function remembered<T>(expenseId: number, work: Promise<T>): Promise<T> {
  const others = underWay.get(expenseId) ?? new Set()
  underWay.set(expenseId, others.add(work))
  const forget = () => {
    others.delete(work)
    if (others.size === 0) underWay.delete(expenseId)
  }
  work.then(forget, forget)
  return work
}
