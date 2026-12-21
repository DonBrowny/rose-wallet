import { act, renderHook } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { useNow } from './use-now'

let changeAppState: (state: AppStateStatus) => void
const remove = jest.fn()

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 9, 30, 20) })
  jest.spyOn(global, 'setTimeout')
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeAppState = listener
    return { remove }
  })
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

// The hook's own timers after the first: React has timers of other lengths.
const minuteTimers = () => jest.mocked(setTimeout).mock.calls.filter(([, delay]) => delay === 60_000).length

const minutes = (date: Date) => date.getHours() * 60 + date.getMinutes() - 9 * 60

describe('useNow', () => {
  it('changes as each minute starts', async () => {
    const { result } = await renderHook(() => useNow())
    expect(minutes(result.current)).toBe(30)

    await act(() => jest.advanceTimersByTime(39_000))
    expect(minutes(result.current)).toBe(30)
    await act(() => jest.advanceTimersByTime(1_000))
    expect(minutes(result.current)).toBe(31)
    await act(() => jest.advanceTimersByTime(60_000))
    expect(minutes(result.current)).toBe(32)
  })

  it('catches up when the app comes back to the front, not when it leaves', async () => {
    const { result } = await renderHook(() => useNow())
    jest.setSystemTime(new Date(2026, 11, 21, 9, 45))

    await act(() => changeAppState('background'))
    expect(minutes(result.current)).toBe(30)
    await act(() => changeAppState('active'))
    expect(minutes(result.current)).toBe(45)

    // The timer started again; there are not two.
    const before = minuteTimers()
    await act(() => jest.advanceTimersByTime(60_000))
    expect(minutes(result.current)).toBe(46)
    expect(minuteTimers()).toBe(before + 1)
  })

  it('stops when the screen closes', async () => {
    const { unmount } = await renderHook(() => useNow())
    await unmount()

    jest.advanceTimersByTime(180_000)
    expect(minuteTimers()).toBe(0)
    expect(remove).toHaveBeenCalled()
  })
})
