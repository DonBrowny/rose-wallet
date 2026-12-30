import { keptOnTable, layOutPaper, MAX_ZOOM, PAGE_GAP, pagesInView, zoomedAt } from './paper-place'

// A table of 400 by 480.
const layOut = (...pages: [width: number, height: number][]) =>
  layOutPaper(
    pages.map(([width, height]) => ({ width, height })),
    400,
    480
  )
const PHOTO = layOut([3, 4])
const LONG = layOut([1, 6])
const WIDE = layOut([3, 1])
const TWO_PAGES = layOut([210, 297], [210, 297])
const TWO_TICKETS = layOut([3, 1], [3, 1])
const FORTY = layOut(...Array.from({ length: 40 }, () => [100, 100] as [number, number]))

const rest = (layout: typeof PHOTO) => keptOnTable({ scale: 1, x: 0, y: 0 }, layout)

it('lays the pages one under the other, as wide as the table and 8 apart', () => {
  expect(layOut([100, 50], [50, 100]).pages).toEqual([
    { top: 0, height: 200 },
    { top: 200 + PAGE_GAP, height: 800 },
  ])
  expect(layOut([100, 50], [50, 100]).paperHeight).toBe(1008)
  expect(layOut().paperHeight).toBe(0)
})

it('starts at the top, and a paper lower than the table lies in the middle', () => {
  expect(rest(PHOTO)).toEqual({ scale: 1, x: 0, y: 0 })
  expect(rest(WIDE).y).toBeCloseTo((480 - 400 / 3) / 2)
})

it('scrolls a long paper to its end and no further, and never to the side at its own size', () => {
  expect(keptOnTable({ scale: 1, x: 70, y: -99999 }, LONG)).toEqual({ scale: 1, x: 0, y: 480 - 2400 })
  expect(keptOnTable({ scale: 1, x: -70, y: 50 }, LONG)).toEqual({ scale: 1, x: 0, y: 0 })
})

it('zooms up to 4 times and not below the size of the screen', () => {
  const middle = { x: 200, y: 240 }
  expect(zoomedAt(rest(PHOTO), 9, middle, PHOTO).scale).toBe(MAX_ZOOM)
  expect(zoomedAt(rest(PHOTO), 0.3, middle, PHOTO)).toEqual(rest(PHOTO))
})

it('keeps the point under the finger where it is', () => {
  const place = zoomedAt(rest(PHOTO), 2.5, { x: 120, y: 200 }, PHOTO)
  // The point of the paper that is under it, before and after.
  expect((120 - place.x) / place.scale).toBeCloseTo(120)
  expect((200 - place.y) / place.scale).toBeCloseTo(200)
})

it('moves that point along when the two fingers move', () => {
  const place = zoomedAt(rest(PHOTO), 2, { x: 200, y: 240 }, PHOTO, { x: 180, y: 220 })
  expect((180 - place.x) / place.scale).toBeCloseTo(200)
  expect((220 - place.y) / place.scale).toBeCloseTo(240)
})

it('leaves no gap at an edge: a point in the corner moves to it', () => {
  expect(zoomedAt(rest(PHOTO), 2, { x: 0, y: 0 }, PHOTO)).toEqual({ scale: 2, x: 0, y: 0 })
  const zoomed = zoomedAt(rest(WIDE), 2.5, { x: 200, y: 240 }, WIDE)
  // Still lower than the table: it stays in the middle.
  expect(zoomed.y).toBeCloseTo((480 - (400 / 3) * 2.5) / 2)
})

it('comes back to its own size in its own place', () => {
  const zoomed = zoomedAt(rest(LONG), 2.5, { x: 390, y: 470 }, LONG)
  const back = zoomedAt(zoomed, 1, { x: 10, y: 10 }, LONG)
  expect(back).toMatchObject({ scale: 1, x: 0 })
  expect(back.y).toBeLessThanOrEqual(0)
})

describe('the pages in view', () => {
  const at = (y: number, layout = TWO_PAGES, scale = 1) => pagesInView({ scale, x: 0, y }, layout)

  it('names the one in the middle of the table', () => {
    expect(at(0)).toEqual({ first: 0, last: 0, current: 0 })
    // Both can be seen, the first one more.
    expect(at(-160)).toEqual({ first: 0, last: 1, current: 0 })
    expect(at(-400)).toEqual({ first: 0, last: 1, current: 1 })
  })

  it('names the last one at the end, also when the one before it is in the middle', () => {
    const layout = layOut([1, 1], [1, 1], [10, 1])
    const end = 480 - layout.paperHeight
    expect(at(end, layout)).toEqual({ first: 0, last: 2, current: 2 })
    expect(at(end + 20, layout).current).toBe(1)
  })

  it('names the first one when all are on the table together', () => {
    expect(at(rest(TWO_TICKETS).y, TWO_TICKETS)).toEqual({ first: 0, last: 1, current: 0 })
  })

  it('follows a zoomed paper', () => {
    const zoomed = zoomedAt(rest(TWO_TICKETS), 2.5, { x: 200, y: 330 }, TWO_TICKETS)
    expect(pagesInView(zoomed, TWO_TICKETS).current).toBe(1)
  })

  it('finds its place in forty pages', () => {
    expect(at(-(408 * 20), FORTY)).toEqual({ first: 20, last: 21, current: 20 })
    expect(at(480 - FORTY.paperHeight, FORTY)).toEqual({ first: 38, last: 39, current: 39 })
  })

  it('has nothing to name without a page', () => {
    expect(pagesInView({ scale: 1, x: 0, y: 0 }, layOut())).toEqual({ first: 0, last: 0, current: 0 })
  })
})
