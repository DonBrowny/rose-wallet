import { useIsScreenFocused } from '@/hooks/use-is-screen-focused'
import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { TextInput, View } from 'react-native'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'
import { create } from 'zustand'
import { styles } from './keyboard-session.styles'

// The text input the keyboard app is connected to, or is about to be. A blur does not end that, on Android either.
let holder: string | null = null

const useEndedSessions = create(() => ({ count: 0 }))

// The keyboard is gone well within this. It counts only when Android never says so, as when its window has closed.
export const LONGEST_KEYBOARD_CLOSE = 1000

let stopWaiting: (() => void) | null = null

/**
 * Ends the session once the keyboard has closed, unless an input takes over before that.
 *
 * Never sooner (#240). React Native sends the blur of a removed input to Android at the end of the JavaScript task, but
 * an animation on the UI thread can have the removal drawn before that. The blur then finds no input and hides nothing.
 * Android closes the keyboard of an input that is gone by itself, but only while no other view has taken the focus. The
 * view of KeyboardSessionEnd did, in the same task, and the keyboard stayed open with nothing to type into.
 */
function endSession() {
  stopWaiting?.()
  // With no keyboard to wait for, the next task is late enough: the blur has been sent by then.
  const timer = setTimeout(end, KeyboardController.isVisible() ? LONGEST_KEYBOARD_CLOSE : 0)
  const closed = KeyboardEvents.addListener('keyboardDidHide', end)
  stopWaiting = () => {
    clearTimeout(timer)
    closed.remove()
    stopWaiting = null
  }

  function end() {
    stopWaiting?.()
    // An input that took over ends the session itself when it goes.
    if (holder !== null || TextInput.State.currentlyFocusedInput()) return
    useEndedSessions.setState(({ count }) => ({ count: count + 1 }))
  }
}

/**
 * For every text input of the app: ends the keyboard's session when the input is removed after it had the focus, or
 * when another screen covers it (#191). Call the function it returns when the input gets the focus. See
 * KeyboardSessionEnd.
 */
export function useKeyboardSession(autoFocus = false): () => void {
  const input = useId()
  const isScreenFocused = useIsScreenFocused()
  const focusedInput = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput>>(null)

  // An input with autoFocus takes the session as it mounts: its focus event comes later.
  useLayoutEffect(() => {
    if (autoFocus) holder = input
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoFocus counts only when the input mounts
  }, [])

  useEffect(
    () => () => {
      if (holder !== input) return
      holder = null
      endSession()
    },
    [input]
  )

  // The screen below stays mounted, but its views leave the window, so Android closes the connection as for a removed
  // input. The blur also closes the keyboard; it does nothing if another input has the focus by now.
  useEffect(() => {
    if (isScreenFocused || holder !== input) return
    holder = null
    if (focusedInput.current) TextInput.State.blurTextInput(focusedInput.current)
    endSession()
  }, [isScreenFocused, input])

  return () => {
    holder = input
    // React Native has noted the input before it calls onFocus.
    focusedInput.current = TextInput.State.currentlyFocusedInput()
  }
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
 * that view: a point, hidden from TalkBack, mounted anew for each session that ends, once the keyboard has closed. The
 * app root has one.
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
