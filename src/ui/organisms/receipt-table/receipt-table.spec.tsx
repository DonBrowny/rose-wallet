import { FRONT, INVOICE, MANUAL_40, WIDE_TICKET, WIDE_TICKETS } from '@/gallery/sample-receipts'
import { talkBackStops } from '@/test-utils/talkback'
import type { ReceiptPaper } from '@/types/receipt'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView, State, type GestureType } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { getAnimatedStyle } from 'react-native-reanimated'
import { ReceiptTable, type ReceiptTableProps } from './receipt-table'
import * as stories from './receipt-table.stories'

const { Playground, Pages } = composeStories(stories)

/** Jest gives the pictures of the stories no address. */
const pagesOf = (paper: ReceiptPaper) =>
  paper.status === 'ready' ? paper.pages.map((page) => ({ ...page, uri: 'file:///page.jpg' })) : []
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const layOut = (width = 400, height = 480) =>
  fireEvent(screen.getByTestId('receipt-table'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  })

async function renderTable(paper: ReceiptPaper, props: Partial<ReceiptTableProps> = {}) {
  await render(
    <ReceiptTable
      pages={pagesOf(paper)}
      accessibilityLabel='Receipt'
      {...props}
    />,
    { wrapper: GestureHandlerRootView }
  )
  await layOut()
}

type Transform = [{ translateX: number }, { translateY: number }, { scale: number }]
// The library's types say that it takes and gives nothing.
const animatedStyle = getAnimatedStyle as unknown as (view: unknown) => { transform: Transform }

function place() {
  const [{ translateX: x }, { translateY: y }, { scale }] = animatedStyle(
    screen.getByTestId('receipt-table-paper')
  ).transform
  return { x, y, scale }
}

async function fire(gesture: string, events: Record<string, number>[]) {
  await act(() => fireGestureHandler(getByGestureTestId(`receipt-table-${gesture}`), events))
}

async function doubleTap(x: number, y: number) {
  await fire('double-tap', [
    { state: State.BEGAN, x, y },
    { state: State.ACTIVE, x, y },
    { state: State.END, x, y },
  ])
  await wait(300)
}

async function drag(translationX: number, translationY: number, velocityY = 0) {
  await fire('pan', [
    { state: State.BEGAN, translationX: 0, translationY: 0 },
    { state: State.ACTIVE, translationX: 0, translationY: 0 },
    { state: State.ACTIVE, translationX, translationY },
    { state: State.END, translationX, translationY, velocityX: 0, velocityY },
  ])
  await wait(60)
}

async function pinch(scale: number, focalX = 200, focalY = 240) {
  await fire('pinch', [
    { state: State.BEGAN, scale: 1, focalX, focalY },
    { state: State.ACTIVE, scale: 1, focalX, focalY },
    { state: State.ACTIVE, scale, focalX, focalY },
    { state: State.END, scale, focalX, focalY },
  ])
  await wait(60)
}

it('is one image to TalkBack', async () => {
  await renderTable(FRONT.paper, { accessibilityLabel: 'Receipt 2 of 3, a photo, added 12 December 2026' })
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: 'Receipt 2 of 3, a photo, added 12 December 2026', role: 'image' }),
  ])
})

it('lays the paper as wide as the table, from its top', async () => {
  await renderTable(FRONT.paper)
  expect(place()).toEqual({ scale: 1, x: 0, y: 0 })
  expect(screen.getByTestId('receipt-table-page-1')).toHaveStyle({ top: 0, height: (400 * 4) / 3 })
})

it('zooms from its top left corner, from which its place is counted', async () => {
  await renderTable(FRONT.paper, { startPlace: { scale: 2.5, x: 0, y: 0 } })
  expect(animatedStyle(screen.getByTestId('receipt-table-paper'))).toMatchObject({ transformOrigin: [0, 0, 0] })
})

it('has Android draw the image as large as it is, which the small print of a long paper needs', async () => {
  await renderTable(FRONT.paper)
  expect(screen.getByTestId('receipt-table-page-1-image').props.resizeMethod).toBe('none')
})

it('zooms in where it is tapped twice, and back with the next two taps', async () => {
  await renderTable(FRONT.paper)
  await doubleTap(100, 200)
  expect(place()).toEqual({ scale: 2.5, x: -150, y: -300 })
  await doubleTap(100, 200)
  expect(place()).toMatchObject({ scale: 1, x: 0 })
})

it('follows a pinch up to 4 times, and not below its own size', async () => {
  await renderTable(FRONT.paper)
  await pinch(2)
  expect(place()).toEqual({ scale: 2, x: -200, y: -240 })
  await pinch(9)
  expect(place().scale).toBe(4)
  await pinch(0.05)
  expect(place()).toMatchObject({ scale: 1, x: 0 })
})

// Jest runs each gesture alone. What one does to another is decided by Android, from these relations.
it('lets a drag or a pinch end a double tap, so that two quick flicks do not zoom', async () => {
  await renderTable(FRONT.paper)
  const gesture = (name: string) => getByGestureTestId(`receipt-table-${name}`) as GestureType
  const runsBeside = (name: string) => gesture(name).config.simultaneousWith

  expect(runsBeside('double-tap')).toEqual([])
  expect(runsBeside('pan')).toEqual([gesture('pinch')])
  expect(runsBeside('pinch')).toEqual([gesture('pan')])
})

it('moves with a finger, to its end and no further', async () => {
  await renderTable(FRONT.paper)
  await drag(-50, -30)
  // Not to the side at its own size.
  expect(place()).toEqual({ scale: 1, x: 0, y: -30 })
  await drag(0, -4000)
  expect(place().y).toBeCloseTo(480 - (400 * 4) / 3)
  await drag(0, 4000)
  expect(place().y).toBe(0)

  await doubleTap(200, 240)
  const before = place()
  await drag(-40, 25)
  expect(place()).toEqual({ scale: 2.5, x: before.x - 40, y: before.y + 25 })
})

it('goes on after a fling', async () => {
  await renderTable(MANUAL_40.paper)
  await drag(0, -100, -1500)
  await wait(200)
  expect(place().y).toBeLessThan(-110)
})

it('is not stopped in a fling by a page that has just been drawn', async () => {
  await renderTable(MANUAL_40.paper)
  await drag(0, -100, -1500)
  await screen.rerender(
    <ReceiptTable
      pages={pagesOf(MANUAL_40.paper)}
      accessibilityLabel='Receipt'
    />
  )
  const { y } = place()
  await wait(200)
  expect(place().y).toBeLessThan(y - 10)
})

it('keeps a paper lower than the table in its middle, whatever the finger does', async () => {
  await renderTable(WIDE_TICKET.paper)
  const middle = (480 - 400 / 3) / 2
  expect(place().y).toBeCloseTo(middle)
  await drag(30, 100)
  expect(place().x).toBe(0)
  expect(place().y).toBeCloseTo(middle)
})

it('tells the pages in view at the start and when they change, and draws only those and the next', async () => {
  const onPagesInView = jest.fn()
  await renderTable(MANUAL_40.paper, { onPagesInView })
  expect(onPagesInView.mock.calls).toEqual([[{ first: 0, last: 0, current: 0 }]])
  const drawn = () => screen.queryAllByTestId(/^receipt-table-page-\d+-image$/).map(({ props }) => props.testID)
  expect(drawn()).toEqual(['receipt-table-page-1-image', 'receipt-table-page-2-image'])
  expect(screen.getAllByTestId(/^receipt-table-page-\d+$/)).toHaveLength(40)

  // A page is 565.7 high, and the next one 8 under it.
  await drag(0, -5737)
  expect(onPagesInView).toHaveBeenLastCalledWith({ first: 10, last: 10, current: 10 })
  expect(drawn()).toEqual([10, 11, 12].map((page) => `receipt-table-page-${page}-image`))
})

it('names the page that is zoomed in, and the first one when both are on the table again', async () => {
  const onPagesInView = jest.fn()
  await renderTable(WIDE_TICKETS.paper, { onPagesInView })
  await doubleTap(200, 330)
  expect(onPagesInView).toHaveBeenLastCalledWith(expect.objectContaining({ current: 1 }))
  await doubleTap(200, 330)
  expect(onPagesInView).toHaveBeenLastCalledWith({ first: 0, last: 1, current: 0 })
})

it('has a skeleton of its own size for a page that is not drawn', async () => {
  const [first] = pagesOf(INVOICE.paper)
  await renderTable(FRONT.paper, { pages: [first, { width: 100, height: 50 }] })
  expect(screen.getByTestId('receipt-table-page-1-image')).toBeTruthy()
  expect(screen.queryByTestId('receipt-table-page-2-image')).toBeNull()
  expect(screen.getByTestId('receipt-table-page-2')).toHaveStyle({ height: 200 })
})

it('stays where it is when the words under it take another line', async () => {
  await renderTable(MANUAL_40.paper)
  await drag(0, -3000)
  await layOut(400, 460)
  await wait(60)
  expect(place()).toEqual({ scale: 1, x: 0, y: -3000 })
})

it.each([
  ['Playground', Playground],
  ['Pages', Pages],
])('renders the %s story', async (_, Story) => {
  await render(<Story />, { wrapper: GestureHandlerRootView })
  expect(screen.getByRole('image')).toBeTruthy()
})
