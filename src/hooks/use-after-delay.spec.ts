import { act, renderHook } from '@testing-library/react-native'
import { useAfterDelay } from './use-after-delay'

describe('useAfterDelay', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('turns true once the delay has passed', async () => {
    const { result } = await renderHook(() => useAfterDelay(300))
    expect(result.current).toBe(false)

    await act(async () => jest.advanceTimersByTime(299))
    expect(result.current).toBe(false)

    await act(async () => jest.advanceTimersByTime(1))
    expect(result.current).toBe(true)
  })

  it('is true at once without a delay', async () => {
    const { result } = await renderHook(() => useAfterDelay(0))
    expect(result.current).toBe(true)
  })
})
