import { TRANSACTION_TYPE } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { getSkippedSms, markSavedSmsMatched } from '@/services/database/sms-messages-repository'
import { findSureSpends, type FoundSpend, type SureSpend } from '@/services/transaction-ingest/find-sure-spends'
import type { ReviewTxn } from '@/types/sms-parsing'
import { SMSDataExtractor } from './sms-data-extractor-service'
import { SmsSyncService, type SyncResult } from './sms-sync-service'

/** A spend that waits for review. */
export interface QueuedSpend extends ReviewTxn, FoundSpend {
  /** The merchant and category Rose is sure of, or null. A spend can wait all the same: it may be a duplicate, say. */
  sure: SureSpend | null
}

/**
 * The spends in the stored messages that wait for review, newest first. It does not read the phone's messages: a scan
 * does (scanMessages). `exceptScan`: see findSureSpends.
 */
export async function fetchReviewQueue({ exceptScan }: { exceptScan?: Date } = {}): Promise<QueuedSpend[]> {
  await markSavedSmsMatched(getDrizzleDb())
  return withSureSpends(spendsIn(await SmsSyncService.triageQueue()), exceptScan)
}

/**
 * The spends the user skipped, newest first, read as the queue reads them: each one here shows in the review once it is
 * brought back. One whose format is ignored by now is left out until the format is used again.
 */
export async function fetchSkippedSpends(): Promise<QueuedSpend[]> {
  return withSureSpends(spendsIn(await SmsSyncService.triageStored(await getSkippedSms())))
}

/** The spends of a triage, newest first. */
export function spendsIn(result: SyncResult): ReviewTxn[] {
  // Pattern-matched messages: deterministic extraction, linked to their pattern.
  // Everything here is queue-row-backed, so sms.id is the DB id.
  const fromPatterns: ReviewTxn[] = result.extracted.map((e) => ({
    smsId: Number(e.sms.id),
    patternId: e.patternId,
    amount: e.amount,
    type: e.type,
    merchantRaw: e.merchantRaw?.trim() ?? '',
    date: e.sms.date,
    sender: e.sms.address,
    body: e.sms.body,
  }))

  // Unmatched candidates: parser-library bootstrap so new banks show up before
  // their pattern exists; reviewing them in the patterns screen creates one.
  const fromCandidates: ReviewTxn[] = []
  for (const candidate of result.candidates) {
    const intent = candidate.type === TRANSACTION_TYPE.Credit ? 'income' : 'expense'
    const fields = SMSDataExtractor.extract(candidate.sms.body, intent)
    const amount = fields.amount?.value
    if (!amount || amount <= 0) continue

    fromCandidates.push({
      smsId: Number(candidate.sms.id),
      amount,
      type: candidate.type,
      merchantRaw: fields.merchant?.trim() ?? '',
      date: candidate.sms.date,
      sender: candidate.sms.address,
      body: candidate.sms.body,
      bank: fields.bank?.name,
    })
  }

  // Money in is not a spend. Its messages stay in the queue, where the scan for message formats finds them.
  return [...fromPatterns, ...fromCandidates]
    .filter(({ type }) => type === TRANSACTION_TYPE.Debit)
    .sort((a, b) => b.date - a.date || b.smsId - a.smsId)
}

/** The spends with what Rose is sure of by now. When that can't be read, it is sure of none: they can still be reviewed. */
export async function withSureSpends(spends: readonly ReviewTxn[], exceptScan?: Date): Promise<QueuedSpend[]> {
  let found: FoundSpend[] = []
  try {
    found = await findSureSpends(getDrizzleDb(), spends, exceptScan)
  } catch (error) {
    console.warn('Finding what Rose is sure about failed', error)
  }
  return spends.map((spend, index) => ({ ...spend, ...(found[index] ?? { sure: null, guessId: null }) }))
}
