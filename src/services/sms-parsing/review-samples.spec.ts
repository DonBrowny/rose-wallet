import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { getReviewSamples } from './review-samples'

jest.mock('@/services/database/message-formats-repository')
jest.mock('@/utils/mmkv/pattern-samples')

const DATE = new Date(2026, 7, 17)
const message = {
  id: 7,
  sender: 'AD-HDFCBK-S',
  body: 'HDFC Bank: Rs 2,140.00 spent on Card XX8891 at BIGBASKET on 17-08-26',
  date: DATE,
}

function haveMessages(latest: object[]) {
  jest.mocked(fetchMessageFormat).mockResolvedValue({ latest } as never)
}

describe('getReviewSamples', () => {
  it('gives the stored samples', async () => {
    const samples = [{ smsId: 1 } as ReviewTxn]
    jest.mocked(getPatternSamplesByName).mockReturnValue(samples)

    haveMessages([message])

    expect(await getReviewSamples(3, 'name')).toBe(samples)
  })

  it('gives the newest messages in place of the samples when the format stopped reading them (#283)', async () => {
    jest.mocked(getPatternSamplesByName).mockReturnValue([{ smsId: 1 } as ReviewTxn])
    jest.mocked(fetchMessageFormat).mockResolvedValue({ latest: [message], stoppedReading: true } as never)

    expect(await getReviewSamples(3, 'name')).toEqual([
      expect.objectContaining({ smsId: 7, amount: 2140, merchantRaw: 'BIGBASKET' }),
    ])
  })

  it('gives the latest messages when there are no samples, with what the format reads', async () => {
    jest.mocked(getPatternSamplesByName).mockReturnValue([])
    haveMessages([{ ...message, amount: 2140, merchant: 'BIG BASKET' }])

    expect(await getReviewSamples(3, 'name')).toEqual([
      expect.objectContaining({
        smsId: 7,
        amount: 2140,
        merchantRaw: 'BIG BASKET',
        date: DATE.getTime(),
        body: message.body,
      }),
    ])
  })

  it('reads a message itself when the format cannot', async () => {
    jest.mocked(getPatternSamplesByName).mockReturnValue([])
    haveMessages([message])

    expect(await getReviewSamples(3, 'name')).toEqual([
      expect.objectContaining({ amount: 2140, merchantRaw: 'BIGBASKET' }),
    ])
  })

  it('gives nothing for a format that is gone', async () => {
    jest.mocked(getPatternSamplesByName).mockReturnValue([])
    jest.mocked(fetchMessageFormat).mockResolvedValue(null)

    expect(await getReviewSamples(3, 'name')).toEqual([])
  })
})
