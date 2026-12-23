import { useIsScreenFocused } from '@/hooks/use-is-screen-focused'
import { useId, useLayoutEffect, useState } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import { create } from 'zustand'

// The height of each footer the user can see now, from the foot of the screen, by the id of the one that drew it.
const useFooterStore = create<Record<string, number>>(() => ({}))

/** How high the footer reaches that a toast must sit above, with the navigation bar in it. 0 with no footer. */
export function useFooterHeight(): number {
  return useFooterStore((footers) => Math.max(0, ...Object.values(footers)))
}

/**
 * Keeps toasts above something pinned to the foot of the screen, so they never cover its buttons (#184). Pass what it
 * returns to the `onLayout` of the view that reaches the foot. FooterActionBar and BottomSheet do this themselves: only
 * a footer drawn another way needs it.
 *
 * It counts while the view is mounted, its screen is not under another one, and `isShown` is true. `above` is the
 * height of what lies on top of the measured view.
 */
export function useToastFooter({ isShown = true, above = 0 } = {}): (event: LayoutChangeEvent) => void {
  const id = useId()
  const isScreenFocused = useIsScreenFocused()
  const [height, setHeight] = useState(0)
  const reach = isShown && isScreenFocused && height > 0 ? height + above : 0

  useLayoutEffect(() => {
    if (reach === 0) return
    useFooterStore.setState({ [id]: reach })
    return () => useFooterStore.setState(({ [id]: _, ...others }) => others, true)
  }, [id, reach])

  // Laid out on whole pixels, a footer of 100 dp measures a fraction more or less.
  return (event) => setHeight(Math.round(event.nativeEvent.layout.height))
}
