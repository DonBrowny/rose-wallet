import type { SmsTransaction } from '@/services/transaction-ingest/save-sms-transaction'
import type { ReviewTxn } from '@/types/sms-parsing'

/** A waiting spend as what is compared with the ledger, and saved in it. */
export function toSms(spend: ReviewTxn): SmsTransaction {
  return {
    smsId: spend.smsId,
    occurredAt: new Date(spend.date),
    sender: spend.sender,
    body: spend.body,
    amount: spend.amount,
    type: spend.type,
    merchantName: spend.merchantRaw,
  }
}
