import type { ComponentRef } from 'react'
import type { View } from 'react-native'

export interface MeasuredBox {
  /** Relative to the view's parent. */
  x: number
  y: number
  width: number
  height: number
  /** Relative to the screen. */
  pageX: number
  pageY: number
}

/** What a View's or a Text's ref holds: a native view, which can measure itself. */
type Measurable = Pick<ComponentRef<typeof View>, 'measure'>

/**
 * Measures a view now, for a layout effect. With the New Architecture, `measure` answers at once in
 * `useLayoutEffect`, and a state update made there is drawn in the same frame as the first render. So a
 * layout that depends on measured sizes never shows its unmeasured state. `onLayout` arrives only after
 * the first frame is drawn: keep it to hear about later changes.
 *
 * Calls back only for a view that has a size. Does nothing for a missing view, or where `measure`
 * answers later (the old architecture) or never (Jest).
 */
export function measureNow(view: Measurable | null | undefined, onBox: (box: MeasuredBox) => void): void {
  view?.measure((x, y, width, height, pageX, pageY) => {
    if (width > 0 || height > 0) onBox({ x, y, width, height, pageX, pageY })
  })
}
