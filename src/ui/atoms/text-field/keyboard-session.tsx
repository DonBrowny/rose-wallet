import { useEffect, useId, useLayoutEffect } from 'react'
import { TextInput, View } from 'react-native'
import { create } from 'zustand'
import { styles } from './keyboard-session.styles'

// The text input the keyboard app is connected to, or is about to be. A blur does not end that, on Android either.
let holder: string | null = null

const useEndedSessions = create(() => ({ count: 0 }))

// Runs after React has finished the update that removed the input: an input that takes over in it is known by then,
// and keeps the focus.
function endSessionIfFree() {
  if (holder !== null || TextInput.State.currentlyFocusedInput()) return
  useEndedSessions.setState(({ count }) => ({ count: count + 1 }))
}

/**
 * For every text input of the app: ends the keyboard's session when the input is removed after it had the focus.
 * Call the function it returns when the input gets the focus. See KeyboardSessionEnd.
 */
export function useKeyboardSession(autoFocus = false): () => void {
  const input = useId()

  // An input with autoFocus takes the session as it mounts: its focus event comes later.
  useLayoutEffect(() => {
    if (autoFocus) holder = input
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoFocus counts only when the input mounts
  }, [])

  useEffect(
    () => () => {
      if (holder !== input) return
      holder = null
      queueMicrotask(endSessionIfFree)
    },
    [input]
  )

  return () => {
    holder = input
  }
}

/**
 * Keeps Android's Back working after a text input that had the focus is removed (#178).
 *
 * Android gives every key to the keyboard app first. When the input it is connected to is removed and nothing else
 * takes the focus, Android closes the connection without telling the keyboard app. Gboard can then still take Back
 * and send it on through the closed connection, where it is lost: no BackHandler hears it. On Android 15 it starts once
 * letters come from a physical keyboard (or Maestro) while the on-screen one is hidden, and lasts until Gboard's
 * process ends. On Android 16 the on-screen keyboard alone is reported to start it (ljreaux/MeadTools#581).
 *
 * Any view that is not a text input starts a new session when it gets the focus, and the keyboard app lets go. This is
 * that view: a point, hidden from TalkBack, mounted anew for each session that ends. The app root has one.
 */
export function KeyboardSessionEnd() {
  const count = useEndedSessions((state) => state.count)
  if (count === 0) return null

  return (
    <View
      key={count}
      testID='keyboard-session-end'
      // Despite its name it works on phones: the view takes the focus when it mounts, in touch mode too.
      hasTVPreferredFocus
      collapsable={false}
      pointerEvents='none'
      importantForAccessibility='no-hide-descendants'
      accessibilityElementsHidden
      style={styles.view}
    />
  )
}
