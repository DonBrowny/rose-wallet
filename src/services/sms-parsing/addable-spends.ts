import { PATTERN_STATUS } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { ensurePatternSmsLinks, getPatterns } from '@/services/database/patterns-repository'
import { getSmsLeftToUser } from '@/services/database/sms-messages-repository'
import { insertSmsTransactions } from '@/services/database/transactions-repository'
import { smsRow } from '@/services/transaction-ingest/save-sms-transaction'
import { withoutPossibleDuplicates, type SureSms } from '@/services/transaction-ingest/without-possible-duplicates'
import type { ReviewTxn } from '@/types/sms-parsing'
import { isCompletedSpend } from '@/utils/pattern/is-transaction-candidate'
import type { KnownSpend } from './known-spends'
import { spendsIn, type QueuedSpend } from './review-queue'
import { toSms } from './to-sms'
import { SmsSyncService } from './sms-sync-service'

/** A queued spend that may be added without the user looking at it. */
export interface AddableSpend extends SureSms {
  spend: ReviewTxn
}

/**
 * The queued spends that may be added without a look at each, the oldest first: of two that may be one, the later one
 * is left. A scan adds them by itself (scanMessages), and the review offers them together (findMoreSpends).
 */
export async function addableSpends(queue: readonly QueuedSpend[]): Promise<AddableSpend[]> {
  const db = getDrizzleDb()
  const approved = await approvedFormatIds()
  const leftToUser = await getSmsLeftToUser(db)
  const leftIds = new Set(leftToUser.map(({ id }) => id))
  const sure = [...queue]
    .reverse()
    .filter((spend) => isSettled(spend, approved) && !leftIds.has(spend.smsId))
    .flatMap(({ sure, ...spend }) => (sure ? { spend, sure, sms: toSms(spend) } : []))
  return withoutPossibleDuplicates(db, sure, spendsIn(await SmsSyncService.triageStored(leftToUser)).map(toSms))
}

/** The scan that adds spends by itself, and what it found to be in the ledger already. */
export interface AddingScan {
  at: Date
  known: readonly KnownSpend[]
}

/**
 * Adds these spends, all of them or none, and resolves to the ids of the new expenses. An addition is one new row and
 * nothing else: no name, merchant or category. So deleting it takes everything back (takeBackSpends). `scan`: the one
 * that does it by itself; without it the user does. What it found in the ledger is linked in the same write.
 */
export async function addSpends(spends: readonly AddableSpend[], scan?: AddingScan): Promise<number[]> {
  const known = scan?.known ?? []
  // First, so that nothing can fail once they are added. A message belongs to its format, added or not.
  await ensurePatternSmsLinks(
    [...spends, ...known].flatMap(({ spend: { patternId, smsId } }) =>
      patternId === undefined ? [] : { patternId, smsId }
    )
  )
  return insertSmsTransactions(
    getDrizzleDb(),
    spends.map(({ sms, sure: { merchantId, categoryId } }) => ({
      ...smsRow(sms, { merchantId, categoryId }),
      smsId: sms.smsId,
      addedByScanAt: scan?.at,
    })),
    scan && known.map(({ payment }) => ({ ...payment, scanAt: scan.at }))
  )
}

async function approvedFormatIds(): Promise<Set<number>> {
  const { active } = await getPatterns()
  return new Set(active.filter(({ status }) => status === PATTERN_STATUS.Approved).map(({ id }) => id))
}

/**
 * The user approved its format, and the message says that the money is spent. A message is matched with a format by
 * how alike they are, and every format counts as money out: a payment that came back, is on hold or failed can pass
 * for one.
 */
function isSettled({ patternId, body, merchantRaw }: QueuedSpend, approved: ReadonlySet<number>): boolean {
  return patternId !== undefined && approved.has(patternId) && isCompletedSpend(body, merchantRaw)
}
