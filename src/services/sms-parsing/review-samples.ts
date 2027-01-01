import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import type { MessageFormatDetail } from '@/types/message-format'
import type { ReviewTxn } from '@/types/sms-parsing'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { SMSDataExtractor } from './sms-data-extractor-service'

/**
 * The messages to tag for a format: its samples, or its latest messages when it has none (approved before v1.3.0). A
 * format that stopped reading its newest messages shows those (#283): its samples have the old words, and Approve would
 * build the old template again. What Rose reads in a message is tagged: the format's reading, or the first reading.
 */
export async function getReviewSamples(id: number, name: string): Promise<ReviewTxn[]> {
  const samples = getPatternSamplesByName(name)
  const format = await fetchMessageFormat(id)
  return samples.length > 0 && !format?.stoppedReading ? samples : latestOf(format)
}

function latestOf(format: MessageFormatDetail | null): ReviewTxn[] {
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
