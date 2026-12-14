// Picks the messages of an SMS backup the app would read, and turns messages its pattern
// engine extracted into ingest rows (ticket #58). Node only and development only: never
// import this from app code.
import type { TransactionType } from '@/db/schema'
import type { IngestRow } from '@/services/transaction-ingest/ingest-transactions'
import { isTransactionalSender } from '@/utils/sms/is-transactional-sender'
import { extractAccountHint } from '@/utils/transaction-identity/extract-account-hint'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import type { SMSMessage } from 'rose-sms-reader'
import { INBOX, type BackedUpSms } from './sms-backup'

export interface SmsIngestRow extends IngestRow {
  message: SMSMessage
  patternId: number
}

export interface SmsSelectionCounts {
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
  kept: number
}

export interface SmsSelectionOptions {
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

/**
 * The inbox messages from business senders, in received order, as the app's reader gives
 * them, with counts of what was dropped. The app's sender filter needs a -S / -T suffix;
 * this also keeps the older suffix-less form, so a backup's earlier years are read too.
 */
export function selectSms(
  messages: readonly BackedUpSms[],
  options: SmsSelectionOptions = {}
): { messages: SMSMessage[]; counts: SmsSelectionCounts } {
  const counts: SmsSelectionCounts = {
    read: messages.length,
    notInbox: 0,
    outOfRange: 0,
    otherSender: 0,
    repeated: 0,
    senderWithoutSuffix: 0,
    kept: 0,
  }
  const seen = new Set<string>()
  const kept: SMSMessage[] = []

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
    kept.push({
      id: String(kept.length + 1),
      address: message.address,
      body: message.body,
      date: message.date,
      read: true,
      type: INBOX,
    })
  }
  counts.kept = kept.length
  return { messages: kept, counts }
}

export interface PatternExtraction {
  patternId: number
  type: TransactionType
  amount: number
  merchantRaw?: string
}

/**
 * A message the pattern engine read, as an ingest row: amount, type and merchant from the
 * pattern; reference and account read from the text; bank from the sender.
 */
export function smsIngestRow(message: SMSMessage, extraction: PatternExtraction): SmsIngestRow {
  return {
    message,
    patternId: extraction.patternId,
    amount: extraction.amount,
    type: extraction.type,
    occurredAt: new Date(message.date),
    narration: message.body,
    ref: referenceFromRow(null, message.body) ?? null,
    merchantName: extraction.merchantRaw?.trim() || null,
    account: extractAccountHint(message.body) ?? null,
    bank: bankFromSender(message.address) ?? null,
  }
}

/** The bank a sender id belongs to, read from the 6-character header. */
export function bankFromSender(address: string): string | undefined {
  const header = address.trim().split('-')[1] ?? ''
  return SENDER_BANKS.find(([pattern]) => pattern.test(header))?.[1]
}
