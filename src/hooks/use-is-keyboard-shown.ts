import { useEffect, useState } from 'react'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'

/** Whether the phone's keyboard is up or on its way up. It changes as the keyboard starts to move. */
export function useIsKeyboardShown(): boolean {
  const [isShown, setIsShown] = useState(() => KeyboardController.isVisible())

  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardWillShow', () => setIsShown(true))
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setIsShown(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return isShown
}
