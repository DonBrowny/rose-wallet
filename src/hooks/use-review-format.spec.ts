import { DERIVED } from '@/gallery/sample-formats'
import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import type { ReviewTxn } from '@/types/sms-parsing'
import { act, renderHook } from '@testing-library/react-native'
import { useReviewFormat } from './use-review-format'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/sms-parsing/review-samples')

const SAMPLES = [{ smsId: 1, body: 'one' } as ReviewTxn]

beforeEach(() => {
  jest.resetAllMocks()
})

describe('useReviewFormat', () => {
  it('gives the format and the messages to tag', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(DERIVED)
    jest.mocked(getReviewSamples).mockResolvedValue(SAMPLES)

    const { result } = await renderHook(() => useReviewFormat(2))

    expect(result.current).toMatchObject({ format: DERIVED, samples: SAMPLES, isLoading: false, failed: false })
    expect(getReviewSamples).toHaveBeenCalledWith(2, DERIVED.name)
  })

  it('loads until the messages are there', async () => {
    jest.mocked(fetchMessageFormat).mockReturnValue(new Promise(() => {}))

    expect((await renderHook(() => useReviewFormat(2))).result.current.isLoading).toBe(true)
  })

  it('gives null for a format that is gone', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(null)

    expect((await renderHook(() => useReviewFormat(2))).result.current).toMatchObject({
      format: null,
      samples: [],
      isLoading: false,
    })
  })

  it('fails when the format cannot be read, and loads again on retry', async () => {
    jest.mocked(fetchMessageFormat).mockRejectedValueOnce(new Error('disk')).mockResolvedValue(DERIVED)
    jest.mocked(getReviewSamples).mockResolvedValue(SAMPLES)

    const { result } = await renderHook(() => useReviewFormat(2))
    expect(result.current).toMatchObject({ isLoading: false, failed: true })

    await act(async () => result.current.retry())
    expect(result.current).toMatchObject({ format: DERIVED, samples: SAMPLES, failed: false })
  })
})
