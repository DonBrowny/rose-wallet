import { TRANSACTION_TYPE } from '@/db/schema'
import { nextReadStart } from '@/services/sms-parsing/next-read-start'
import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SmsSyncService, type SyncResult } from '@/services/sms-parsing/sms-sync-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReviewTxn } from '@/types/sms-parsing'
import { storage } from '@/utils/mmkv/storage'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'

function getOneMonthAgoTimestamp(): number {
  const d = new Date()
  d.setMonth(d.getMonth() - 1)
  return d.getTime()
}

/** Stores the messages that arrived since the last read, and triages everything that waits. */
async function readNewMessages(): Promise<SyncResult> {
  const endTimestamp = Date.now()
  const startTimestamp =
    nextReadStart(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT), endTimestamp) ?? getOneMonthAgoTimestamp()
  const result = await SmsSyncService.syncWithQueue({ startTimestamp, endTimestamp })
  // Everything Android has stored up to here is in the queue now, reviewed or not.
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, endTimestamp)
  return result
}

/** The spends that wait for review, newest first. Without SMS access, those already stored: it never asks for it. */
export async function fetchSMSTransactions(): Promise<ReviewTxn[]> {
  const { granted } = await SMSPermissionService.checkPermission()
  const result = granted ? await readNewMessages() : await SmsSyncService.triageQueue()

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

export const SMS_TRANSACTIONS_QUERY_KEY = 'sms-transactions'

/**
 * The spends that wait for review. New messages are read again whenever `now` changes (useToday: on focus, and when
 * the app comes back).
 */
export function useSMSTransactions(now: Date) {
  const query = useQuery({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY], queryFn: fetchSMSTransactions, staleTime: 0 })
  const { refetch } = query

  useEffect(() => {
    // Joins a read that is under way, such as the first one.
    refetch({ cancelRefetch: false })
  }, [now, refetch])

  return query
}
