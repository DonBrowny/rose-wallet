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
  // Not navigation.isFocused(): that is still false while a new screen mounts.
  const [isFocused, setIsFocused] = useState(true)

  useEffect(() => {
    if (!navigation) return
    const stopFocus = navigation.addListener('focus', () => setIsFocused(true))
    const stopBlur = navigation.addListener('blur', () => setIsFocused(false))
    return () => {
      stopFocus()
      stopBlur()
    }
  }, [navigation])

  return isFocused
}
