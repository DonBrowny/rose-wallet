import { useIsScreenFocused } from '@/hooks/use-is-screen-focused'
import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { TextInput, View, type HostInstance } from 'react-native'
import { useAnimatedRef } from 'react-native-reanimated'
import { create } from 'zustand'
import { blurNow, readyToBlur } from './blur-now'
import { styles } from './keyboard-session.styles'

// The text input the keyboard app is connected to, or is about to be. A blur does not end that, on Android either.
let holder: string | null = null

const useEndedSessions = create(() => ({ count: 0 }))

// Runs after React has finished the update that removed the input, or that mounted the screen over it: an input that takes
// over in it is known by then, and keeps the focus.
function endSessionIfFree() {
  if (holder !== null || TextInput.State.currentlyFocusedInput()) return
  useEndedSessions.setState(({ count }) => ({ count: count + 1 }))
}

/**
 * For every text input of the app: when the input is removed after it had the focus, or when another screen covers it
 * (#191), closes the keyboard and ends its session. Call the function it returns when the input gets the focus. See
 * KeyboardSessionEnd.
 */
export function useKeyboardSession(autoFocus = false): () => void {
  const input = useId()
  const isScreenFocused = useIsScreenFocused()
  const focusedInput = useRef<HostInstance | null>(null)
  const commandRef = useAnimatedRef()

  // An input with autoFocus takes the session as it mounts: its focus event comes later.
  useLayoutEffect(() => {
    if (autoFocus) holder = input
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoFocus counts only when the input mounts
  }, [])

  // In the update that removes the input, before React Native has it. Later, the input can be gone already: Android then
  // gives the focus to another field or to KeyboardSessionEnd, and the keyboard stays open (#240).
  useLayoutEffect(
    () => () => {
      if (hasFocus(focusedInput.current)) blurNow(commandRef)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the input goes: a blur would stop the typing
    []
  )

  useEffect(
    () => () => {
      if (holder !== input) return
      holder = null
      queueMicrotask(endSessionIfFree)
    },
    [input]
  )

  // The screen below stays mounted, but its views leave the window, so Android closes the connection as for a removed
  // input. The blur also closes the keyboard; it does nothing if another input has the focus by now.
  useEffect(() => {
    if (isScreenFocused || holder !== input) return
    holder = null
    if (hasFocus(focusedInput.current)) {
      blurNow(commandRef)
      TextInput.State.blurTextInput(focusedInput.current)
    }
    endSessionIfFree()
  }, [isScreenFocused, input, commandRef])

  return () => {
    holder = input
    // React Native has noted the input before it calls onFocus.
    focusedInput.current = TextInput.State.currentlyFocusedInput() ?? null
    if (focusedInput.current) readyToBlur(commandRef, focusedInput.current)
  }
}

function hasFocus(input: HostInstance | null): input is HostInstance {
  return !!input && input === TextInput.State.currentlyFocusedInput()
}

/**
 * Keeps Android's Back working after a text input that had the focus is removed (#178) or covered by a screen (#191).
 *
 * Android gives every key to the keyboard app first. When the input it is connected to is removed and nothing else
 * takes the focus, Android closes the connection without telling the keyboard app, which goes on holding that input.
 * Whether Back is then lost depends on the version of Gboard. 16.4.3 can take Back and send it on through the closed
 * connection, where no BackHandler hears it; 18.8.4 holds the input too, but leaves Back alone. With 16.4.3 on Android
 * 15 it starts once letters come from a physical keyboard (or Maestro) while the on-screen one is hidden, and lasts until
 * Gboard's process ends. On Android 16 the on-screen keyboard alone is reported to start it (ljreaux/MeadTools#581).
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
