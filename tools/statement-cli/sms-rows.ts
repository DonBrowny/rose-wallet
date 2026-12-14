// Turns backed-up SMS into ingest rows with the app's rule-based pieces (ticket #58): the
// sender filter, the candidate filter for the direction, the rule-based extractor for the
// amount, merchant and bank, and the reference and account readers. Node only and
// development only: never import this from app code.
import type { TransactionType } from '@/db/schema'
import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import type { IngestRow } from '@/services/transaction-ingest/ingest-transactions'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { isTransactionalSender } from '@/utils/sms/is-transactional-sender'
import { extractAccountHint } from '@/utils/transaction-identity/extract-account-hint'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import { INBOX, type BackedUpSms } from './sms-backup'

export interface SmsIngestRow extends IngestRow {
  message: BackedUpSms
}

export interface SmsRowCounts {
  read: number
  /** Not in the inbox (sent, drafts…). */
  notInbox: number
  /** Outside the from / to dates. */
  outOfRange: number
  /** Sender is not a business sender (phone numbers, promotional and government senders). */
  otherSender: number
  /** Same sender, time and text as an earlier message. */
  repeated: number
  /** Kept senders in the older format without a -S / -T suffix (before mid-2025). */
  senderWithoutSuffix: number
  /** No completed debit or credit in the text (OTPs, offers, failures, reminders). */
  notTransaction: number
  /**
   * A shop's or app's own message about a payment: not from a known bank sender and naming no
   * account or card. The bank reports the same payment, so it is not a ledger row.
   */
  notFromBank: number
  /** A transaction whose amount could not be read. */
  noAmount: number
  debit: number
  credit: number
  withReference: number
  withAccount: number
  withBank: number
}

export interface SmsRowsOptions {
  /** Keep messages received on or after this time. */
  from?: Date
  /** Keep messages received before this time. */
  to?: Date
}

const OLD_BUSINESS_SENDER = /^[A-Z]{2}-[A-Z0-9]{6}$/i
// Bank codes inside sender ids ("VM-HDFCBK-S", "JD-SBIUPI-S"), named as the default templates name them
const SENDER_BANKS: [RegExp, string][] = [
  [/HDFC/i, 'HDFC'],
  [/ICICI/i, 'ICICI'],
  [/SBI/i, 'SBI'],
  [/AXIS/i, 'AXIS'],
  [/KOTAK/i, 'KOTAK'],
]

/** Ingest rows for the transactional messages of a backup, in received order, with counts of what was dropped. */
export function smsToIngestRows(
  messages: readonly BackedUpSms[],
  options: SmsRowsOptions = {}
): { rows: SmsIngestRow[]; counts: SmsRowCounts } {
  const counts: SmsRowCounts = {
    read: messages.length,
    notInbox: 0,
    outOfRange: 0,
    otherSender: 0,
    repeated: 0,
    senderWithoutSuffix: 0,
    notTransaction: 0,
    notFromBank: 0,
    noAmount: 0,
    debit: 0,
    credit: 0,
    withReference: 0,
    withAccount: 0,
    withBank: 0,
  }
  const seen = new Set<string>()
  const rows: SmsIngestRow[] = []

  for (const message of [...messages].sort((a, b) => a.date - b.date)) {
    if (message.box !== INBOX) {
      counts.notInbox += 1
      continue
    }
    if (
      (options.from && message.date < options.from.getTime()) ||
      (options.to && message.date >= options.to.getTime())
    ) {
      counts.outOfRange += 1
      continue
    }
    const oldSender = OLD_BUSINESS_SENDER.test(message.address.trim())
    if (!isTransactionalSender(message.address) && !oldSender) {
      counts.otherSender += 1
      continue
    }
    const identity = `${message.address}\u0000${message.date}\u0000${message.body}`
    if (seen.has(identity)) {
      counts.repeated += 1
      continue
    }
    seen.add(identity)
    if (oldSender) counts.senderWithoutSuffix += 1

    const row = smsToIngestRow(message)
    if (row === 'not-transaction') counts.notTransaction += 1
    else if (row === 'not-from-bank') counts.notFromBank += 1
    else if (row === 'no-amount') counts.noAmount += 1
    else {
      counts[row.type] += 1
      if (row.ref) counts.withReference += 1
      if (row.account) counts.withAccount += 1
      if (row.bank) counts.withBank += 1
      rows.push(row)
    }
  }
  return { rows, counts }
}

/**
 * One message as an ingest row, or why it is not one. Only the bank's messages count: one
 * from a known bank sender, or one naming the user's account or card. A shop's or app's
 * message about the same payment would otherwise be matched to, or stored beside, the bank's.
 */
export function smsToIngestRow(message: BackedUpSms): SmsIngestRow | 'not-transaction' | 'not-from-bank' | 'no-amount' {
  const type: TransactionType | null = isTransactionCandidate(message.body)
  if (!type) return 'not-transaction'
  const senderBank = bankFromSender(message.address)
  const account = extractAccountHint(message.body) ?? null
  if (!senderBank && !account) return 'not-from-bank'

  const fields = SMSDataExtractor.extract(message.body, type === 'debit' ? 'expense' : 'income')
  const amount = fields.amount?.value
  if (!amount || !Number.isFinite(amount) || amount <= 0) return 'no-amount'

  return {
    message,
    amount,
    type,
    occurredAt: new Date(message.date),
    narration: message.body,
    ref: referenceFromRow(null, message.body) ?? null,
    merchantName: fields.merchant ?? null,
    account,
    bank: senderBank ?? fields.bank?.name ?? null,
  }
}

/** The bank a sender id belongs to, read from the 6-character header. */
export function bankFromSender(address: string): string | undefined {
  const header = address.trim().split('-')[1] ?? ''
  return SENDER_BANKS.find(([pattern]) => pattern.test(header))?.[1]
}
