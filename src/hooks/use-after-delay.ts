import { useEffect, useState } from 'react'

/** ms a list shows nothing while it loads, before its skeleton (design answer on #107). */
export const LOADING_DELAY = 300

/** False until `delay` ms after the first render; true from the start for 0. */
export function useAfterDelay(delay: number): boolean {
  const [passed, setPassed] = useState(delay <= 0)

  useEffect(() => {
    if (passed) return
    const timer = setTimeout(() => setPassed(true), delay)
    return () => clearTimeout(timer)
  }, [delay, passed])

  return passed
}
