import { renderHook } from '@testing-library/react-native'
import { useLeaveScreen } from './use-leave-screen'

const mockBack = jest.fn()
const mockIsFocused = jest.fn()

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useNavigation: () => ({ isFocused: mockIsFocused }),
}))

describe('useLeaveScreen', () => {
  it.each([
    ['goes back from the screen the user is on', true, 1],
    ['stays where the user went meanwhile', false, 0],
  ])('%s', async (_, focused, times) => {
    mockBack.mockClear()
    mockIsFocused.mockReturnValue(focused)
    const { result } = await renderHook(() => useLeaveScreen())

    result.current()

    expect(mockBack).toHaveBeenCalledTimes(times)
  })
})
