import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { SMSDataExtractor } from './sms-data-extractor-service'

/** The messages to tag for a format: its samples, or its latest messages when it has none (approved before v1.3.0). */
export async function getReviewSamples(id: number, name: string): Promise<ReviewTxn[]> {
  const samples = getPatternSamplesByName(name)
  if (samples.length > 0) return samples

  const format = await fetchMessageFormat(id)
  return (format?.latest ?? []).map(({ id: smsId, sender, body, date, amount, merchant }) => {
    const fields = SMSDataExtractor.extract(body, 'expense')
    return {
      smsId,
      sender,
      body,
      date: date.getTime(),
      type: 'debit',
      amount: amount ?? fields.amount?.value ?? 0,
      merchantRaw: merchant ?? fields.merchant ?? '',
      bank: fields.bank?.name,
    }
  })
}
