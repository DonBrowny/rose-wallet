import { getDrizzleDb } from '@/services/database/db'
import { getSmsLeftToUser } from '@/services/database/sms-messages-repository'
import { findKnownPayments, type KnownPayment } from '@/services/transaction-ingest/find-known-payments'
import type { ReviewTxn } from '@/types/sms-parsing'
import { isCompletedSpend } from '@/utils/pattern/is-transaction-candidate'
import { saysMoneyLeft } from '@/utils/pattern/says-money-left'
import type { QueuedSpend } from './review-queue'
import { toSms } from './to-sms'

/** A waiting spend that is certainly a payment Rose already has. */
export interface KnownSpend {
  spend: ReviewTxn
  payment: KnownPayment
}

/**
 * The queued spends that a scan links to their payment without a question (findKnownPayments), the oldest first.
 *
 * Their format need not be approved: a reference and an amount that agree with the ledger check the reading better than
 * an approval does. But the message has to say plainly that the money left (saysMoneyLeft). One about the same payment
 * that says it came back, or is on hold, is news for the user, and so is the one of an account that got it. What they took back or skipped is theirs to decide about.
 */
export async function findKnownSpends(queue: readonly QueuedSpend[], scanAt: Date): Promise<KnownSpend[]> {
  const db = getDrizzleDb()
  const spends = [...queue]
    .reverse()
    .filter(({ body, merchantRaw }) => isCompletedSpend(body, merchantRaw) && saysMoneyLeft(body))
  const payments = await findKnownPayments(db, spends.map(toSms), {
    leftToUser: await getSmsLeftToUser(db),
    exceptScan: scanAt,
  })
  const bySms = new Map(spends.map((spend) => [spend.smsId, spend]))
  return payments.map((payment) => ({ spend: bySms.get(payment.smsId)!, payment }))
}
