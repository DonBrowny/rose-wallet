import { placeCoachmark, RING_OUTSET, scrimPath, TIP_MARGIN, type Box } from './place-coachmark'

const INSETS = { top: 24, bottom: 24 }
/** The add button: 60, 20 from the right and 24 over the navigation bar. */
const addButton = (width: number, height: number): Box => ({
  x: width - 80,
  y: height - INSETS.bottom - 24 - 60,
  width: 60,
  height: 60,
})
/** The first message format: under the header, the summary and the filters. */
const firstCard = (width: number, y = 250, height = 200): Box => ({ x: 20, y, width: width - 40, height })

const SCREENS = [
  { width: 360, height: 640 },
  { width: 360, height: 780 },
  { width: 412, height: 915 },
]

describe('placeCoachmark', () => {
  it.each(
    SCREENS.flatMap((layer) => [
      { layer, name: 'the add button', anchor: addButton(layer.width, layer.height) },
      { layer, name: 'the first card', anchor: firstCard(layer.width) },
      { layer, name: 'a tall first card, low on the screen', anchor: firstCard(layer.width, 330, 290) },
    ])
  )('never covers $name or its ring at $layer.width × $layer.height', ({ layer, anchor }) => {
    const { side, offset, maxHeight } = placeCoachmark(anchor, layer, INSETS)
    const top = side === 'below' ? offset : layer.height - offset - maxHeight
    const foot = side === 'below' ? offset + maxHeight : layer.height - offset

    // As high as it can get, the tip is clear of the element, its ring and both bars.
    if (side === 'below') expect(top).toBeGreaterThan(anchor.y + anchor.height + RING_OUTSET)
    else expect(foot).toBeLessThan(anchor.y - RING_OUTSET)
    expect(top).toBeGreaterThanOrEqual(INSETS.top)
    expect(foot).toBeLessThanOrEqual(layer.height - INSETS.bottom)
  })

  it('sits under the first card, as 63 draws, and over the add button, as 64 draws', () => {
    const layer = { width: 412, height: 915 }

    expect(placeCoachmark(firstCard(412), layer, INSETS)).toMatchObject({ side: 'below', offset: 464, arrowLeft: 60 })
    expect(placeCoachmark(addButton(412, 915), layer, INSETS)).toMatchObject({ side: 'above', offset: 126 })
  })

  it.each([360, 412])('points at the middle of the add button at %i wide', (width) => {
    const anchor = addButton(width, 800)
    const { arrowLeft } = placeCoachmark(anchor, { width, height: 800 }, INSETS)

    expect(TIP_MARGIN + arrowLeft + 7).toBe(anchor.x + 30)
  })

  it('keeps the arrow off the round corners for an element at the edge', () => {
    const layer = { width: 360, height: 800 }

    expect(placeCoachmark({ x: 0, y: 100, width: 20, height: 20 }, layer, INSETS).arrowLeft).toBe(16)
    expect(placeCoachmark({ x: 340, y: 100, width: 20, height: 20 }, layer, INSETS).arrowLeft).toBe(290)
  })

  it('goes under the element as soon as it fits there, also with more room above', () => {
    const layer = { width: 412, height: 700 }
    // 194 dp below the card, 208 above it.
    const anchor = firstCard(412, 258, 202)

    expect(placeCoachmark(anchor, layer, INSETS)).toMatchObject({ side: 'above', maxHeight: 208 })
    expect(placeCoachmark(anchor, layer, INSETS, 194)).toMatchObject({ side: 'below', maxHeight: 194 })
    expect(placeCoachmark(anchor, layer, INSETS, 195)).toMatchObject({ side: 'above', maxHeight: 208 })
  })

  it('has no negative height where there is no room at all', () => {
    const anchor = { x: 0, y: 0, width: 360, height: 640 }

    expect(placeCoachmark(anchor, { width: 360, height: 640 }, INSETS).maxHeight).toBe(0)
  })
})

describe('scrimPath', () => {
  it('is the layer, with a round-cornered hole 6 larger than the element', () => {
    expect(scrimPath({ x: 100, y: 200, width: 60, height: 60 }, 18, { width: 412, height: 915 })).toBe(
      'M0 0H412V915H0Z' +
        'M118 194h24a24 24 0 0 1 24 24v24a24 24 0 0 1 -24 24' +
        'h-24a24 24 0 0 1 -24 -24v-24a24 24 0 0 1 24 -24Z'
    )
  })
})
