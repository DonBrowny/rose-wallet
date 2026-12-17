import { GAUGE, gaugeEndColor } from '@/theme/expense-tokens'
import type { AppTheme } from '@/theme/light'
import type { PaceState } from '@/theme/pace'
import { StyleSheet } from 'react-native-unistyles'

// The drawing, from design-handoff/html/screens/04-Home.html and 25-Home-over.html: a 300 × 172 view
// box with a half circle of radius 126 round (150, 150). The drawing scales with the width of the
// gauge; the text inside it does not.
export const VIEW_WIDTH = 300
export const VIEW_HEIGHT = 172
const CENTER_X = 150
const CENTER_Y = 150

/** "M24 150 A126 126 0 0 1 276 150": the arc from the left end, over the top, to the right end. */
export const ARC_PATH = `M${CENTER_X - GAUGE.radius} ${CENTER_Y} A${GAUGE.radius} ${GAUGE.radius} 0 0 1 ${CENTER_X + GAUGE.radius} ${CENTER_Y}`

/** The length of the arc, about 395.8. The fill is a dash of this length, pushed back by the part not spent. */
export const ARC_LENGTH = Math.PI * GAUGE.radius

/** Over budget: a dot of this radius at the end of the arc (25-Home-over). */
export const OVER_DOT_RADIUS = 7

/** The pace tick: 1.5 wide, from 15 inside the arc's centre line to 15 outside it. */
export const TICK_WIDTH = 1.5

// Room between the outer end of the tick and its "On pace" label, in view box units.
const TICK_LABEL_GAP = 2

// The gauge sits 4 below the top of its box, and the text inside the arc starts 78 below that top.
const TOP_PADDING = 4
const CENTER_TOP = 78

export interface Point {
  x: number
  y: number
}

/** The point on a circle round the arc's centre at `fraction` of the way along the arc (0 left, 1 right). */
export function arcPoint(fraction: number, radius: number = GAUGE.radius): Point {
  const angle = Math.PI * (1 - fraction)
  return { x: CENTER_X + radius * Math.cos(angle), y: CENTER_Y - radius * Math.sin(angle) }
}

/** The tick across the arc at `fraction`: from 15 inside the arc to 15 outside it. */
export function tickLine(fraction: number): { from: Point; to: Point } {
  return {
    from: arcPoint(fraction, GAUGE.radius - GAUGE.tickInset),
    to: arcPoint(fraction, GAUGE.radius + GAUGE.tickInset),
  }
}

// The "On pace" label's corner nearest the arc's centre sits on this circle.
const TICK_LABEL_RADIUS = GAUGE.radius + GAUGE.tickInset + TICK_LABEL_GAP

/**
 * Whether the "On pace" label, `labelWidth` wide, stays inside a gauge `gaugeWidth` wide with the tick
 * at `fraction` (both in dp). Near the ends of the arc the label sits beside the tick, outside the
 * arc, and on a narrow gauge it would be cut off by the screen's edge, so the gauge hides it there.
 */
export function tickLabelFits(fraction: number, gaugeWidth: number, labelWidth: number): boolean {
  if (gaugeWidth <= 0 || labelWidth <= 0) return false
  const anchor = arcPoint(fraction, TICK_LABEL_RADIUS)
  const angle = Math.PI * (1 - fraction)
  const left = (anchor.x / VIEW_WIDTH) * gaugeWidth + labelWidth * (-0.5 + 0.5 * Math.cos(angle))
  return left >= 0 && left + labelWidth <= gaugeWidth
}

/** How far along its dash the fill starts, so that `fraction` of the arc is drawn. */
export function fillOffset(fraction: number): number {
  return ARC_LENGTH * (1 - fraction)
}

/**
 * The colours the drawing takes as props. The gauge passes this to withUnistyles, so the drawing
 * follows the theme like a style does. The end of the gradient depends on the pace state.
 */
export function gaugeColorProps(theme: AppTheme) {
  const end = (state: PaceState) => gaugeEndColor(theme, state)

  return {
    colors: {
      track: theme.colors.gaugeTrack,
      start: theme.colors.gaugeStart,
      mid: theme.colors.gaugeMid,
      end: { fresh: end('fresh'), under: end('under'), on: end('on'), ahead: end('ahead'), over: end('over') },
      tick: theme.colors.textPrimary,
    },
  }
}

export type GaugeColors = ReturnType<typeof gaugeColorProps>['colors']

export const styles = StyleSheet.create((theme) => ({
  // The drawing and the text inside the arc lie over each other, side by side in a row with the text
  // pulled back by the full width. A row is as high as its higher child, so the gauge is as high as
  // the drawing (with ₹0 and the budget under its ends) or as the text, whichever is higher.
  container: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: TOP_PADDING,
  },
  // The box of the drawing: as wide as the gauge, in the view box's proportions.
  dial: {
    width: '100%',
    aspectRatio: VIEW_WIDTH / VIEW_HEIGHT,
  },
  // The "On pace" label beyond the outer end of the tick. Its corner nearest the arc's centre sits on
  // that point: centred above the tick at the top of the arc, beside it near the ends.
  // It is placed from the nearer side of the gauge, so it always has the wider part of the gauge to lay
  // out in: placed from the left on the right half, a label is squeezed to the room left of the edge
  // and cut to "ON".
  // Until it is measured, and where it does not fit (tickLabelFits), it is laid out but not shown.
  tickLabel: (fraction: number, fits: boolean) => {
    const anchor = arcPoint(fraction, TICK_LABEL_RADIUS)
    const angle = Math.PI * (1 - fraction)
    const x = (anchor.x / VIEW_WIDTH) * 100
    const top = `${(anchor.y / VIEW_HEIGHT) * 100}%` as const
    const translateY = `${-50 - 50 * Math.sin(angle)}%` as const

    if (x <= 50) {
      return {
        position: 'absolute',
        opacity: fits ? 1 : 0,
        left: `${x}%`,
        top,
        transform: [{ translateX: `${-50 + 50 * Math.cos(angle)}%` }, { translateY }],
      }
    }

    return {
      position: 'absolute',
      opacity: fits ? 1 : 0,
      right: `${100 - x}%`,
      top,
      transform: [{ translateX: `${50 + 50 * Math.cos(angle)}%` }, { translateY }],
    }
  },
  // ₹0 and the budget, under the two ends of the arc.
  ends: {
    position: 'absolute',
    left: 2,
    right: 2,
    bottom: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  // The text inside the arc, over the drawing (see container). A narrow gauge grows to fit the text
  // instead of clipping it; a wide one keeps ₹0 and the budget inside its box.
  center: {
    width: '100%',
    marginLeft: '-100%',
    paddingTop: CENTER_TOP - TOP_PADDING,
    alignItems: 'center',
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
    marginTop: 7,
  },
  budget: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 5,
  },
  pill: {
    marginTop: 11,
  },
}))

/** The pencil after "of ₹60,000 budget" when the budget can be changed from the gauge. */
export const EDIT_ICON_SIZE = 12

// The budget line is 16 high; taps reach it over at least 44.
export const EDIT_HIT_SLOP = { top: 14, bottom: 14, left: 8, right: 8 }
