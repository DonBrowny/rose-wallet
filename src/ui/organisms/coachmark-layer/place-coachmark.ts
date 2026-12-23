import { ARROW_SIZE, type CoachmarkSide } from '@/ui/molecules/coachmark/coachmark.styles'

export interface Size {
  width: number
  height: number
}

/** A box in the layer's own coordinates, in dp. */
export interface Box extends Size {
  x: number
  y: number
}

/** The ring round the element: 4 of bgScreen, then 2 of brand. */
export const RING_GAP = 4
export const RING_WIDTH = 2
export const RING_OUTSET = RING_GAP + RING_WIDTH

/** The tip keeps this far from the sides of the screen. */
export const TIP_MARGIN = 20
// And this far from the status and navigation bars.
const TIP_END_MARGIN = 8

// Between the element and the tip: 14 under it (63), 18 over it (64). Both are more than the ring.
const GAP: Record<CoachmarkSide, number> = { below: 14, above: 18 }

// 63's arrow, at a card as wide as the tip: 60 from the tip's left.
const ARROW_LEFT = 60
// The arrow keeps clear of the tip's round corners (radius lg, 16).
const ARROW_MARGIN = 16

export interface CoachmarkPlace {
  side: CoachmarkSide
  /** The tip's top (below) from the top of the layer, or its foot (above) from the foot of the layer. */
  offset: number
  /** The room on that side: the tip is never higher. */
  maxHeight: number
  /** From the tip's left edge to the arrow's. */
  arrowLeft: number
}

/**
 * Where a tip goes for an element: under it when it fits there, as 63 draws it, or else on the side with more room. It
 * is never higher than the room on its side, so it cannot cover the element. `tipHeight` is undefined until the tip has
 * been measured: then the side with more room is the first guess. The arrow points at the middle of a small element (the add button), and near the left of a wide one (a card).
 */
export function placeCoachmark(
  anchor: Box,
  layer: Size,
  insets: { top: number; bottom: number },
  tipHeight?: number
): CoachmarkPlace {
  const tipTop = anchor.y + anchor.height + GAP.below
  const tipFoot = anchor.y - GAP.above
  const roomBelow = layer.height - insets.bottom - TIP_END_MARGIN - tipTop
  const roomAbove = tipFoot - insets.top - TIP_END_MARGIN
  const fitsBelow = tipHeight !== undefined && tipHeight <= roomBelow
  const side: CoachmarkSide = fitsBelow || roomBelow >= roomAbove ? 'below' : 'above'

  const tipWidth = layer.width - 2 * TIP_MARGIN
  const middle = anchor.x + anchor.width / 2 - TIP_MARGIN - ARROW_SIZE / 2
  const wanted = anchor.width > tipWidth / 2 ? ARROW_LEFT : middle
  const last = tipWidth - ARROW_MARGIN - ARROW_SIZE

  return {
    side,
    offset: side === 'below' ? tipTop : layer.height - tipFoot,
    maxHeight: Math.max(0, side === 'below' ? roomBelow : roomAbove),
    arrowLeft: Math.max(ARROW_MARGIN, Math.min(wanted, last)),
  }
}

/** The whole layer with a round-cornered hole for the element and its ring: filled with the even-odd rule. */
export function scrimPath(anchor: Box, radius: number, layer: Size): string {
  const x = anchor.x - RING_OUTSET
  const y = anchor.y - RING_OUTSET
  const width = anchor.width + 2 * RING_OUTSET
  const height = anchor.height + 2 * RING_OUTSET
  const r = Math.min(radius + RING_OUTSET, width / 2, height / 2)
  const corner = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`

  return [
    `M0 0H${layer.width}V${layer.height}H0Z`,
    `M${x + r} ${y}h${width - 2 * r}${corner(r, r)}v${height - 2 * r}${corner(-r, r)}`,
    `h${2 * r - width}${corner(-r, -r)}v${2 * r - height}${corner(r, -r)}Z`,
  ].join('')
}
