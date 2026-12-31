import type { HostInstance } from 'react-native'
import { dispatchCommand, type AnimatedRef } from 'react-native-reanimated'
import { runOnUISync } from 'react-native-worklets'

/**
 * Takes the focus from a text input, and closes the keyboard, before anything React does next is drawn (#240).
 *
 * The blur of React Native can come too late for an input that is being removed. React Native sends it to Android at the
 * end of the JavaScript task, but Reanimated, for an animation that changes a size, can draw what React has made before
 * that. The input is then gone, and its blur closes nothing.
 *
 * A command of Reanimated is with Android when this returns, and Android carries out commands before it draws. Call
 * readyToBlur when the input gets the focus: Reanimated knows the input only some time after that.
 */
export function blurNow(input: AnimatedRef) {
  runOnUISync(() => {
    'worklet'
    dispatchCommand(input, 'blur')
  })
}

export function readyToBlur(ref: AnimatedRef, input: HostInstance) {
  ref(input)
}
