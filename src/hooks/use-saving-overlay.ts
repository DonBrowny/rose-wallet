import { useState } from 'react'

/** A save that is done before this shows nothing: it would only flash. */
export const OVERLAY_AFTER = 500
/** Once it shows, it stays long enough to be read. */
export const OVERLAY_STAYS = 800

export interface SavingOverlayState {
  /** How many files the save waits for. */
  waitingFor: number
}

export type SavingOverlayControl = ReturnType<typeof createControl>

function createControl(setShown: (shown: SavingOverlayState | null) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let since: number | null = null

  function show(waitingFor = 0) {
    clearTimeout(timer)
    since ??= Date.now()
    setShown({ waitingFor })
  }

  return {
    begin() {
      timer = setTimeout(show, OVERLAY_AFTER)
    },
    /** At once, with how many files are waited for. Called again when that changes. */
    show,
    async end() {
      clearTimeout(timer)
      if (since === null) return
      const rest = since + OVERLAY_STAYS - Date.now()
      if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest))
      since = null
      setShown(null)
    },
  }
}

/**
 * When the layer over a form shows while it is saved. Gives what it shows, or null, and how a save says where it is:
 * begin(), show() for work that takes a while, and end(), which is waited for before anything else happens: the toast,
 * the question or the next screen.
 */
export function useSavingOverlay() {
  const [shown, setShown] = useState<SavingOverlayState | null>(null)
  const [control] = useState(() => createControl(setShown))
  return [shown, control] as const
}
