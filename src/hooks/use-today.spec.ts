import { act, renderHook } from '@testing-library/react-native'
import { useFocusEffect } from 'expo-router'
import { AppState, type AppStateStatus } from 'react-native'
import { useToday } from './use-today'

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))

let focus: () => void
let changeAppState: (state: AppStateStatus) => void

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 7, 31, 23, 59) })
  jest.mocked(useFocusEffect).mockImplementation((effect) => {
    focus = effect
  })
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeAppState = listener
    return { remove: jest.fn() }
  })
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('useToday', () => {
  it('moves to the new day when the screen gets focus', async () => {
    const { result } = await renderHook(() => useToday())
    expect(result.current.getDate()).toBe(31)

    jest.setSystemTime(new Date(2026, 8, 1, 0, 1))
    await act(() => focus())

    expect(result.current.getMonth()).toBe(8)
    expect(result.current.getDate()).toBe(1)
  })

  it('moves to the new day when the app comes back to the front, not when it leaves', async () => {
    const { result } = await renderHook(() => useToday())
    await act(() => focus())
    jest.setSystemTime(new Date(2026, 8, 1, 8, 0))

    await act(() => changeAppState('background'))
    expect(result.current.getDate()).toBe(31)

    await act(() => changeAppState('active'))
    expect(result.current.getDate()).toBe(1)
  })
})
