import type { ReceiptPage } from '@/types/receipt'

// Where a paper lies on its table, and how large. The paper is as wide as the table, and its place is that of its top
// left corner. All of it runs on the UI thread, while the fingers move.

export const MAX_ZOOM = 4
/** How large a double tap makes it: small print is easy to read, and most of a line is still in view. */
export const TAP_ZOOM = 2.5
/** Between two pages. */
export const PAGE_GAP = 8

export interface PaperPlace {
  scale: number
  x: number
  y: number
}

/** The table, and the paper on it at its own size: from 0, each page's top and height. */
export interface PaperLayout {
  width: number
  height: number
  paperHeight: number
  pages: { top: number; height: number }[]
}

export interface PagesInView {
  /** From 0, both included. */
  first: number
  last: number
  /** The one the line under the table names. */
  current: number
}

export function layOutPaper(
  pages: Pick<ReceiptPage, 'width' | 'height'>[],
  width: number,
  height: number
): PaperLayout {
  let top = 0
  const laidOut = pages.map((page) => {
    const place = { top, height: (width * page.height) / page.width }
    top += place.height + PAGE_GAP
    return place
  })
  return { width, height, paperHeight: Math.max(0, top - PAGE_GAP), pages: laidOut }
}

function between(value: number, min: number, max: number): number {
  'worklet'
  return Math.min(max, Math.max(min, value))
}

/** How far the paper can go up and to the left. A paper that is lower than the table stays in its middle. */
export function placeLimits(
  scale: number,
  { width, height, paperHeight }: PaperLayout
): { x: [min: number, max: number]; y: [min: number, max: number] } {
  'worklet'
  const room = height - paperHeight * scale
  return { x: [width - width * scale, 0], y: room > 0 ? [room / 2, room / 2] : [room, 0] }
}

/** The nearest place where the paper still covers the table. */
export function keptOnTable({ scale, x, y }: PaperPlace, layout: PaperLayout): PaperPlace {
  'worklet'
  const size = between(scale, 1, MAX_ZOOM)
  const limits = placeLimits(size, layout)
  return { scale: size, x: between(x, limits.x[0], limits.x[1]), y: between(y, limits.y[0], limits.y[1]) }
}

/** The paper made as large as `scale`, with the point of it that was under `from` now under `to`. */
export function zoomedAt(
  place: PaperPlace,
  scale: number,
  from: { x: number; y: number },
  layout: PaperLayout,
  to = from
): PaperPlace {
  'worklet'
  const size = between(scale, 1, MAX_ZOOM)
  const factor = size / place.scale
  return keptOnTable(
    { scale: size, x: to.x - (from.x - place.x) * factor, y: to.y - (from.y - place.y) * factor },
    layout
  )
}

/** The pages on the table. The one in view is in the middle of it, or the last one once the end is reached. */
export function pagesInView({ scale, y }: PaperPlace, { height, paperHeight, pages }: PaperLayout): PagesInView {
  'worklet'
  const top = -y / scale
  const bottom = top + height / scale
  const middle = (top + bottom) / 2
  let first = -1
  let last = 0
  let current = 0
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    if (page.top < bottom && page.top + page.height > top) {
      if (first < 0) first = index
      last = index
    }
    if (page.top <= middle) current = index
  }
  // Within a pixel: a fling ends on a fraction.
  const fits = paperHeight * scale <= height
  const isAtEnd = paperHeight - bottom < 1
  return { first: Math.max(0, first), last, current: fits ? 0 : isAtEnd ? pages.length - 1 : current }
}
