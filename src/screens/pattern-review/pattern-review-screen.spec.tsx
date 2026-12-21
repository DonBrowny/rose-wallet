import { reviewReset, useAppStore } from '@/hooks/use-store'
import { fireEvent, render } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import React from 'react'
import { PatternReviewScreen } from './pattern-review-screen'

jest.mock('expo-router', () => ({ useRouter: jest.fn() }))

jest.mock('rose-sms-reader', () => ({}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: jest.fn(() => ({
    invalidateQueries: jest.fn(),
  })),
}))

jest.mock('react-native-mmkv', () => ({
  useMMKVBoolean: jest.fn(() => [false, jest.fn()]),
  createMMKV: jest.fn(() => ({
    getString: jest.fn(),
    set: jest.fn(),
    getBoolean: jest.fn(),
    clearAll: jest.fn(),
  })),
}))

const mockPatternReview = useAppStore.use.patternReview as unknown as jest.Mock
jest.mock('@/hooks/use-store', () => {
  const mockPatternReview = jest.fn()
  const mockReviewReset = jest.fn()
  return {
    useAppStore: { use: { patternReview: mockPatternReview } },
    reviewReset: mockReviewReset,
  }
})

describe('PatternReviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('says so without messages, and can still be closed or ignored', async () => {
    const back = jest.fn()
    const onNotExpense = jest.fn()
    ;(useRouter as unknown as jest.Mock).mockReturnValue({ back })
    mockPatternReview.mockReturnValue({
      transactions: [],
      name: '',
      currentIndex: 0,
    })

    const { getByText, getByTestId } = await render(<PatternReviewScreen onNotExpense={onNotExpense} />)
    expect(getByText('This message format has no messages to review.')).toBeTruthy()

    await fireEvent.press(getByText('Not an expense'))
    await fireEvent.press(getByTestId('close-btn'))
    expect(onNotExpense).toHaveBeenCalledTimes(1)
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('renders header and closes via button (resets and navigates back)', async () => {
    mockPatternReview.mockReturnValue({
      transactions: [
        { smsId: 1, amount: 100, type: 'debit', merchantRaw: 'A', bank: 'B', date: 1, sender: 'a', body: 'x' },
        { smsId: 2, amount: 200, type: 'debit', merchantRaw: 'C', bank: 'D', date: 2, sender: 'b', body: 'y' },
      ],
      name: 'PAT',
      currentIndex: 0,
    })

    const backMock = jest.fn()
    ;(useRouter as unknown as jest.Mock).mockReturnValue({ back: backMock })

    const { getByText, getByTestId } = await render(<PatternReviewScreen />)
    expect(getByText('Pattern review')).toBeTruthy()
    expect(getByText('Review sample SMS for this pattern.')).toBeTruthy()

    const closeBtn = getByTestId('close-btn')
    await fireEvent.press(closeBtn)

    expect(reviewReset as unknown as jest.Mock).toHaveBeenCalled()
    expect(backMock).toHaveBeenCalled()
  })

  it('offers "Not an expense" only when the format can be ignored here', async () => {
    mockPatternReview.mockReturnValue({
      transactions: [{ smsId: 1, amount: 100, type: 'debit', merchantRaw: 'A', date: 1, sender: 'a', body: 'x' }],
      name: 'PAT',
      currentIndex: 0,
    })
    const onNotExpense = jest.fn()

    const { getByText, queryByText, rerender } = await render(<PatternReviewScreen onNotExpense={onNotExpense} />)
    await fireEvent.press(getByText('Not an expense'))
    expect(onNotExpense).toHaveBeenCalledTimes(1)

    await rerender(<PatternReviewScreen />)
    expect(queryByText('Not an expense')).toBeNull()
  })
})
