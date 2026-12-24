import { NavigationContext } from 'expo-router/react-navigation'
import { use, useEffect, useState } from 'react'

/**
 * Whether the screen this is on is the one the user sees: false while another screen covers it. It changes once the
 * covering screen has mounted. True where there is no screen, in a spec for one: Expo Router's useIsFocused throws there.
 *
 * What a BottomSheet holds is drawn at the app root, so it counts as on no screen. The BottomSheet itself does not.
 */
export function useIsScreenFocused(): boolean {
  // Expo Router marks this context deprecated. It has no other way to ask without throwing.
  const navigation = use(NavigationContext)
  const [isFocused, setIsFocused] = useState(true)

  useEffect(() => {
    if (!navigation) return
    // A screen can mount under another one, as Home does under a screen opened from a link: no event tells it so.
    // Keep this line here, beside the listeners. While a screen opens, isFocused() can still be false (in Jest it is).
    // The `focus` event follows in the same batch and corrects it, so nothing renders as covered in between. Read at
    // another time, it could take the keyboard from a field with autoFocus.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- in render, isFocused() can be out of date and warns
    setIsFocused(navigation.isFocused())
    const stopFocus = navigation.addListener('focus', () => setIsFocused(true))
    const stopBlur = navigation.addListener('blur', () => setIsFocused(false))
    return () => {
      stopFocus()
      stopBlur()
    }
  }, [navigation])

  return isFocused
}
