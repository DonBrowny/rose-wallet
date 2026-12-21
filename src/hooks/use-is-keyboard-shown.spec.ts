import { act, renderHook } from '@testing-library/react-native'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'
import { useIsKeyboardShown } from './use-is-keyboard-shown'

// The keyboard-controller mock records the listeners.
function fire(event: 'keyboardWillShow' | 'keyboardWillHide') {
  const listener = jest.mocked(KeyboardEvents.addListener).mock.calls.find(([name]) => name === event)?.[1]
  return act(() => (listener as () => void)())
}

beforeEach(() => jest.clearAllMocks())

describe('useIsKeyboardShown', () => {
  it('follows the keyboard as it starts to move', async () => {
    const { result } = await renderHook(() => useIsKeyboardShown())
    expect(result.current).toBe(false)

    await fire('keyboardWillShow')
    expect(result.current).toBe(true)
    await fire('keyboardWillHide')
    expect(result.current).toBe(false)
  })

  it('knows a keyboard that is already up', async () => {
    jest.mocked(KeyboardController.isVisible).mockReturnValueOnce(true)
    const { result } = await renderHook(() => useIsKeyboardShown())
    expect(result.current).toBe(true)
  })

  it('stops listening when its screen goes', async () => {
    const remove = jest.fn()
    jest.mocked(KeyboardEvents.addListener).mockReturnValue({ remove })
    const { unmount } = await renderHook(() => useIsKeyboardShown())
    await unmount()
    expect(remove).toHaveBeenCalledTimes(2)
  })
})
