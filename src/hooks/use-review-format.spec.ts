import { DERIVED } from '@/gallery/sample-formats'
import { fetchMessageFormat } from '@/services/database/message-formats-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import type { ReviewTxn } from '@/types/sms-parsing'
import { renderHook } from '@testing-library/react-native'
import { useReviewFormat } from './use-review-format'
import { useAppStore } from './use-store'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/sms-parsing/review-samples')

const SAMPLES = [{ smsId: 1, body: 'one' } as ReviewTxn]

beforeEach(() => {
  jest.resetAllMocks()
  useAppStore.getState().setPatternReview([], '')
})

describe('useReviewFormat', () => {
  it('puts the messages of the format in the store', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(DERIVED)
    jest.mocked(getReviewSamples).mockResolvedValue(SAMPLES)

    const { result } = await renderHook(() => useReviewFormat(2))

    expect(result.current).toEqual({ format: DERIVED, isLoading: false, failed: false })
    expect(getReviewSamples).toHaveBeenCalledWith(2, DERIVED.name)
    expect(useAppStore.getState().patternReview).toEqual({
      transactions: SAMPLES,
      name: DERIVED.name,
      currentIndex: 0,
    })
  })

  it('loads until the messages are there', async () => {
    jest.mocked(fetchMessageFormat).mockReturnValue(new Promise(() => {}))

    expect((await renderHook(() => useReviewFormat(2))).result.current.isLoading).toBe(true)
  })

  it('gives null for a format that is gone', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(null)

    expect((await renderHook(() => useReviewFormat(2))).result.current).toMatchObject({
      format: null,
      isLoading: false,
    })
  })

  it('fails when the format cannot be read', async () => {
    jest.mocked(fetchMessageFormat).mockRejectedValue(new Error('disk'))

    expect((await renderHook(() => useReviewFormat(2))).result.current).toEqual({ isLoading: false, failed: true })
  })
})
