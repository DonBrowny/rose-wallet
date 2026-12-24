/** In dp. A view's edges are rounded to pixels, so a box round a text can come out up to a pixel narrower than it. */
const PIXEL = 0.5

/** Whether something `width` wide fits in `room`, both measured. Yes until they are (0). */
export function fitsIn(width: number, room: number): boolean {
  return width <= 0 || room <= 0 || width <= room + PIXEL
}

/**
 * Whether to show the short form of a text in `room`, all measured: when the whole one does not fit, and the short one
 * is narrower. "₹38.42 K" is not narrower than "₹38,420", in any theme's font: it would say less, in smaller letters.
 */
export function needsShort(wholeWidth: number, shortWidth: number, room: number): boolean {
  return !fitsIn(wholeWidth, room) && shortWidth < wholeWidth
}
