import { create } from 'zustand'

/** formats: the first card of Message formats (63). add: Home's add button (64). */
export type TourTip = 'formats' | 'add'

interface TourState {
  /** The tip that shows, on the screen it belongs to. The tour goes over two screens, so it outlives both. */
  tip: TourTip | null
}

export const useTourStore = create<TourState>(() => ({ tip: null }))

export function showTip(tip: TourTip): void {
  useTourStore.setState({ tip })
}

export function endTour(): void {
  useTourStore.setState({ tip: null })
}

/** Takes one tip away, and leaves another that has taken its place. */
export function hideTip(tip: TourTip): void {
  if (useTourStore.getState().tip === tip) endTour()
}
