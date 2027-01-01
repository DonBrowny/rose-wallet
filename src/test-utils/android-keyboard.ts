import { blurNow, readyToBlur } from '@/ui/atoms/text-field/blur-now'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { TextInput, type HostInstance } from 'react-native'
import { queryAllByHostType } from './host-queries'

/** The view that ends the keyboard's session (KeyboardSessionEnd). It is hidden from TalkBack. */
export function sessionEnd() {
  return screen.queryByTestId('keyboard-session-end', { includeHiddenElements: true })
}

/**
 * Android's side of the keyboard, which Jest has not. A spec says when Android draws what React has made, and when the
 * blur that React Native sends for a removed field arrives: the two can come in either order (#240). The spec mocks
 * blur-now.ts. As Android does it, seen in the log of the Pixel 9:
 * - A blur closes the keyboard only while its field is still there.
 * - When the field with the focus is gone, the focus goes to KeyboardSessionEnd if that is new, or else to another field
 *   on the screen. The keyboard stays open for both. Only when there is neither, Android closes it.
 * - A command is carried out before what React made is drawn. It reaches only the input its ref was given on focus.
 */
export function androidKeyboard() {
  let isOpen = false
  let field: string | null = null
  let isBlurWaiting = false
  let drawnEnd = sessionEnd()
  // What React Native notes itself, until it has removed the input: Jest's TextInput does not.
  let noted: { testID: string } | null = null

  jest
    .spyOn(TextInput.State, 'currentlyFocusedInput')
    .mockImplementation(() => (noted && isOnScreen(noted.testID) ? noted : null) as unknown as HostInstance)
  const inputs = new Map<unknown, unknown>()
  jest.mocked(readyToBlur).mockImplementation((ref, readyInput) => {
    inputs.set(ref, readyInput)
  })
  jest.mocked(blurNow).mockImplementation((ref) => {
    if (inputs.has(ref) && inputs.get(ref) === noted) isBlurWaiting = true
  })

  // The field is null once it is gone from what is drawn.
  function blur() {
    if (field === null) return
    field = null
    isOpen = false
  }

  return {
    isOpen: () => isOpen,

    async focus(testID: string) {
      noted = { testID }
      await fireEvent(screen.getByTestId(testID), 'focus')
      field = testID
      isOpen = true
      drawnEnd = sessionEnd()
    },

    draw: () =>
      act(() => {
        if (isBlurWaiting) blur()
        isBlurWaiting = false
        const isEndNew = sessionEnd() !== drawnEnd
        drawnEnd = sessionEnd()
        if (field === null || isOnScreen(field)) return
        field = null
        if (!isEndNew && queryAllByHostType('TextInput').length === 0) isOpen = false
      }),

    blurArrives: () => act(blur),
  }
}

function isOnScreen(testID: string) {
  // Testing Library takes the screen away after each test, with the focus where it was.
  return !isTornDown() && screen.queryByTestId(testID) !== null
}

function isTornDown() {
  try {
    return !screen.root
  } catch {
    return true
  }
}
