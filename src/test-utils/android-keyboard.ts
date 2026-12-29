import { act, fireEvent, screen } from '@testing-library/react-native'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'

/** The view that ends the keyboard's session (KeyboardSessionEnd). It is hidden from TalkBack. */
export function sessionEnd() {
  return screen.queryByTestId('keyboard-session-end', { includeHiddenElements: true })
}

/**
 * Android's side of the keyboard, which Jest has not: which field it types into, and what closes it. A spec says when
 * the UI thread draws what React has made, and when the blur that React Native sends for a removed field arrives. The
 * two can come in either order (#240). Use fake timers: they keep the tasks of the app apart from those of the phone.
 *
 * As Android does it: the blur closes the keyboard only while the field is still there, and a field that is gone closes
 * it only when no other view has the focus by then.
 */
export function androidKeyboard() {
  let isOpen = false
  let drawnField: string | null = null
  let drawnEnd = sessionEnd()
  const onHidden = new Set<() => void>()

  jest.mocked(KeyboardController.isVisible).mockImplementation(() => isOpen)
  jest.mocked(KeyboardEvents.addListener).mockImplementation((event, listener) => {
    const hidden = listener as () => void
    if (event === 'keyboardDidHide') onHidden.add(hidden)
    return { remove: () => onHidden.delete(hidden) }
  })

  function close() {
    isOpen = false
    for (const hidden of [...onHidden]) hidden()
  }

  function leaveField() {
    const hasNewEnd = sessionEnd() !== drawnEnd
    drawnEnd = sessionEnd()
    drawnField = null
    if (!hasNewEnd) close()
  }

  return {
    isOpen: () => isOpen,

    /** The user taps the field. `isRising`: the keyboard is on its way, and the app has not heard of it yet. */
    async focus(testID: string, { isRising = false } = {}) {
      await fireEvent(screen.getByTestId(testID), 'focus')
      drawnField = testID
      drawnEnd = sessionEnd()
      isOpen = true
      if (isRising) jest.mocked(KeyboardController.isVisible).mockImplementation(() => false)
    },

    draw: () =>
      act(() => {
        if (drawnField !== null && !screen.queryByTestId(drawnField)) leaveField()
        drawnEnd = sessionEnd()
      }),

    /** A screen opens over the field: it stays in React, but its view leaves the window. */
    cover: () => act(leaveField),

    blurArrives: () =>
      act(() => {
        if (drawnField !== null) close()
      }),
  }
}
