import { GAUGE, gaugeEndColor } from '@/theme/expense-tokens'
import type { AppTheme } from '@/theme/light'
import type { PaceState } from '@/theme/pace'
import { spacing } from '@/theme/scales'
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

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface EndsSize {
  /** The height of the row of ₹0 and the budget. */
  height: number
  /** The width of "₹0". */
  startWidth: number
  /** The width of the budget, such as "₹1,20,000". */
  endWidth: number
}

// ₹0 and the budget sit 2 dp inside the drawing's box (02-Onboarding and 04-Home: left, right and
// bottom 2px).
const ENDS_INSET = 2

/** The least room kept between the pill and ₹0 or the budget beside it. */
export const ENDS_GAP = 8

/**
 * Whether ₹0 and the budget, under the ends of the arc, would run into the pace pill. On a narrow
 * gauge the text inside the arc is taller than the drawing, so the pill comes down to the ends' row;
 * a long pill ("Fresh month · 30 days to go") and a large budget ("₹1,20,000") then overlap. Then the
 * gauge drops the ends below the pill. `dial` is the drawing's box, `pill` the pill's box in the same
 * frame (the text inside the arc lies over the drawing), all in dp. Until all are measured, no.
 */
export function endsCollide(dial: { width: number; height: number }, pill: Box, ends: EndsSize): boolean {
  if (dial.width <= 0 || dial.height <= 0 || pill.width <= 0 || pill.height <= 0 || ends.height <= 0) return false
  const top = dial.height - ENDS_INSET - ends.height
  const bottom = dial.height - ENDS_INSET
  if (pill.y >= bottom || pill.y + pill.height <= top) return false
  const startRight = ENDS_INSET + ends.startWidth + ENDS_GAP
  const endLeft = dial.width - ENDS_INSET - ends.endWidth - ENDS_GAP
  return pill.x < startRight || pill.x + pill.width > endLeft
}

export type EndsPlace = 'unmeasured' | 'arc' | 'below'

/**
 * Where ₹0 and the budget go: under the ends of the arc (`arc`), on a row below the pill (`below`), or
 * nowhere yet (`unmeasured`). Every size starts at 0, so until the drawing, the pill and both labels
 * are measured the gauge cannot tell whether they collide. In that time the labels are laid out under
 * the arc, where they are measured, but not shown: they would show for a frame over the pill on a narrow
 * screen and then jump below it. Once measured, the sizes stay, so a later change of the budget or the
 * pill moves the labels without hiding them first.
 */
export function endsPlace(dial: { width: number; height: number }, pill: Box, ends: EndsSize): EndsPlace {
  const measured =
    dial.width > 0 &&
    dial.height > 0 &&
    pill.width > 0 &&
    pill.height > 0 &&
    ends.height > 0 &&
    ends.startWidth > 0 &&
    ends.endWidth > 0
  if (!measured) return 'unmeasured'
  return endsCollide(dial, pill, ends) ? 'below' : 'arc'
}

/** The least room kept between the large amount, with its ₹, and the arc, on each side. */
const AMOUNT_GAP = 8

/** Between the ₹ and the amount. */
const RUPEE_GAP = spacing.xxs

/**
 * How wide the large amount may be on a gauge `gaugeWidth` wide, when the top of its line is `top` below the top of the
 * drawing and the ₹ beside it `rupeeWidth` wide (all in dp): the distance between the two sides of the arc at that
 * height, less a gap on each side and the ₹. The arc is narrowest up there, so the rest of the line has more. Large text pushes the line down; below the ends of the arc
 * it gets no wider.
 */
export function amountRoom(gaugeWidth: number, top: number, rupeeWidth: number): number {
  const scale = gaugeWidth / VIEW_WIDTH
  const inside = (GAUGE.radius - GAUGE.strokeWidth / 2) * scale
  const above = Math.min(Math.max(CENTER_Y * scale - top, 0), inside)
  const chord = 2 * Math.sqrt(inside ** 2 - above ** 2)
  return Math.max(chord - 2 * AMOUNT_GAP - rupeeWidth - RUPEE_GAP, 0)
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
  // ₹0 and the budget, under the two ends of the arc. Until they are measured (endsPlace), they are
  // laid out here but not shown, like the "On pace" label.
  ends: (shown: boolean) => ({
    position: 'absolute',
    left: ENDS_INSET,
    right: ENDS_INSET,
    bottom: ENDS_INSET,
    flexDirection: 'row',
    justifyContent: 'space-between',
    opacity: shown ? 1 : 0,
  }),
  // Where they would run into the pill (endsCollide): the same row, below the pill, across the gauge.
  endsBelow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.xs,
    paddingHorizontal: ENDS_INSET,
    paddingBottom: ENDS_INSET,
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
    gap: RUPEE_GAP,
    marginTop: 7,
  },
  // An amount too long for it: no wider than the arc leaves (amountRoom).
  amountWithin: (room: number) => ({
    maxWidth: room,
  }),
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
