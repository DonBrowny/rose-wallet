import { useLayoutEffect, useRef } from 'react'
import { useScreenReaderEnabled } from './use-screen-reader-enabled'

/** Longer than a double tap, shorter than it takes to read a button. */
export const TAP_PAUSE = 400

/**
 * For buttons that change what they do, or appear, where a finger just tapped. A tap right after that was meant for
 * what was there before. `role` is what the buttons do now. Gives a function that says whether to act on a tap.
 *
 * With TalkBack on, every tap counts: it goes to the button that was read out, and takes a double tap by itself.
 */
export function useTapPause(role: string): () => boolean {
  const lastRole = useRef(role)
  const changedAt = useRef<number | undefined>(undefined)
  const isScreenReaderEnabled = useScreenReaderEnabled()

  useLayoutEffect(() => {
    if (lastRole.current === role) return
    lastRole.current = role
    changedAt.current = Date.now()
  }, [role])

  return () => isScreenReaderEnabled || changedAt.current === undefined || Date.now() - changedAt.current >= TAP_PAUSE
}
