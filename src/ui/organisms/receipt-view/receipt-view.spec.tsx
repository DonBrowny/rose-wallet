import { FIVE_RECEIPTS, FRONT, INVOICE, THREE_RECEIPTS } from '@/gallery/sample-receipts'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { STRIP_THUMB } from '@/ui/atoms/receipt-thumb/receipt-thumb.styles'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render as renderTree, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { RING_GAP, RING_WIDTH, STRIP_GAP } from './receipt-view.styles'
import * as stories from './receipt-view.stories'

const {
  Playground,
  Photo,
  Zoomed,
  Pdf,
  PageToDraw,
  OnlyOne,
  Loading,
  Failed,
  Preparing,
  LongPaper,
  FinePrint,
  WidePaper,
  PagesTogether,
  FortyPagesNarrow,
  Small,
  Removing,
  RemoveQuestion,
} = composeStories(stories)

const render = (element: ReactElement) => renderTree(element, { wrapper: GestureHandlerRootView })
const heard = () => talkBackStops(screen.container).map(({ name }) => name)
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const layOut = () =>
  fireEvent(screen.getByTestId('receipt'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 480 } },
  })

async function drag(translationY: number) {
  await act(() =>
    fireGestureHandler(getByGestureTestId('receipt-pan'), [
      { state: State.BEGAN, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 0, translationY },
      { state: State.END, translationX: 0, translationY, velocityX: 0, velocityY: 0 },
    ])
  )
  await wait(60)
}

it('says which receipt it is, the paper, what it is, the others, and Share, in this order (92)', async () => {
  await render(<Photo />)
  expect(heard()).toEqual([
    'Back',
    'Receipt 1 of 3',
    'Remove this receipt',
    'Receipt 1 of 3, a photo, added 12 December 2026',
    'Photo · added 12 Dec 2026',
    'Receipt 1 of 3, photo, shown',
    'Receipt 2 of 3, PDF',
    'Receipt 3 of 3, photo',
    'Kept encrypted on this phone only.\nShare it to keep a copy.',
    'Share',
  ])
  expect(screen.getByRole('image', { name: /^Receipt 1 of 3, a photo/ })).toBeTruthy()
})

it('has no number and no strip for the only one', async () => {
  await render(<OnlyOne />)
  expect(heard().slice(0, 6)).toEqual([
    'Back',
    'Receipt',
    'Remove this receipt',
    'Receipt, a photo, added 12 December 2026',
    'Photo · added 12 Dec 2026',
    'Kept encrypted on this phone only.\nShare it to keep a copy.',
  ])
})

it('names the page of a PDF that is in view, and starts another receipt at its first page (94)', async () => {
  const onPagesInView = jest.fn()
  const { rerender } = await render(
    <Pdf
      startPlace={undefined}
      onPagesInView={onPagesInView}
    />
  )
  await layOut()
  expect(screen.getByTestId('receipt-what')).toHaveTextContent('PDF · page 1 of 2 · added 12 Dec 2026')
  await drag(-500)
  expect(screen.getByTestId('receipt-what')).toHaveTextContent('PDF · page 2 of 2 · added 12 Dec 2026')
  expect(onPagesInView).toHaveBeenLastCalledWith({ first: 0, last: 1, current: 1 })

  await rerender(<Photo />)
  expect(screen.getByTestId('receipt-what')).toHaveTextContent('Photo · added 12 Dec 2026')
})

it('calls back for Back, the bin, Share and another receipt, and not for the one that is shown', async () => {
  const calls = { onBack: jest.fn(), onRemove: jest.fn(), onShare: jest.fn(), onShow: jest.fn() }
  await render(<Photo {...calls} />)
  await press('Back')
  await press('Remove this receipt')
  await press('Share')
  await press('Receipt 1 of 3, photo, shown')
  expect(calls.onShow).not.toHaveBeenCalled()
  await press('Receipt 3 of 3, photo')
  expect(calls.onShow).toHaveBeenCalledWith(THREE_RECEIPTS[2].id)
  for (const call of Object.values(calls)) expect(call).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Remove this receipt?')).toBeNull()
})

it('is off while the copy is made ready, and says so', async () => {
  const onShare = jest.fn()
  await render(<Preparing onShare={onShare} />)
  const share = screen.getByRole('button', { name: 'Preparing…' })
  expect(share).toBeDisabled()
  await fireEvent.press(share)
  expect(onShare).not.toHaveBeenCalled()
})

it('holds a skeleton while the file is read, with no page to name yet', async () => {
  await render(<Loading />)
  expect(heard()).toContain('Loading the receipt')
  expect(screen.getByTestId('receipt-what')).toHaveTextContent('PDF · added 12 Dec 2026')
  expect(screen.queryByRole('image')).toBeNull()
})

it('offers to try again when the file cannot be read: Share is off, the bin and the others work', async () => {
  const onRetry = jest.fn()
  const onRemove = jest.fn()
  const onShow = jest.fn()
  await render(
    <Failed
      onRetry={onRetry}
      onRemove={onRemove}
      onShow={onShow}
    />
  )
  expect(screen.getByText('Rose can’t show this receipt right now.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled()
  await press('Try again')
  await press('Remove this receipt')
  await press('Receipt 2 of 3, PDF')
  expect(onRetry).toHaveBeenCalledTimes(1)
  expect(onRemove).toHaveBeenCalledTimes(1)
  expect(onShow).toHaveBeenCalledWith(INVOICE.receipt.id)
})

it('asks before it removes, and says that the expense stays (95)', async () => {
  const onCancelRemove = jest.fn()
  const onConfirmRemove = jest.fn()
  await render(
    <Removing
      onCancelRemove={onCancelRemove}
      onConfirmRemove={onConfirmRemove}
    />
  )
  expect(screen.getByText('Remove this receipt?')).toBeTruthy()
  expect(
    screen.getByText('The ₹5,539 expense stays. The receipt is deleted from Rose and can’t be brought back.')
  ).toBeTruthy()
  expect(screen.queryByTestId('receipt-remove-dialog-tile')).toBeNull()
  await press('Cancel')
  expect(onConfirmRemove).not.toHaveBeenCalled()
  expect(onCancelRemove).toHaveBeenCalledTimes(1)
  await press('Remove')
  expect(onConfirmRemove).toHaveBeenCalledTimes(1)
})

it('rings the one that is shown, in targets of 44 or more that fit in one row at 360 dp', async () => {
  await render(<Small />)
  const [first, second] = FIVE_RECEIPTS.map(({ id }) => screen.getByTestId(`receipt-strip-${id}`))
  expect(first).toHaveStyle({ borderWidth: 2, padding: 2, borderColor: light.colors.brand })
  expect(StyleSheet.flatten(second.props.style).borderColor).toBe('transparent')

  const reach = 2 * (RING_GAP + RING_WIDTH)
  expect(STRIP_THUMB.width + reach).toBeGreaterThanOrEqual(44)
  expect(STRIP_THUMB.height + reach).toBeGreaterThanOrEqual(44)
  expect(5 * STRIP_THUMB.width + 4 * STRIP_GAP).toBeLessThanOrEqual(360 - 40)
  expect(StyleSheet.flatten(first.parent!.props.style)).toMatchObject({ gap: STRIP_GAP - reach })
})

it('shows nothing of a receipt that is gone already', async () => {
  await render(<Photo receipts={THREE_RECEIPTS.filter(({ id }) => id !== FRONT.receipt.id)} />)
  expect(talkBackStops(screen.container)).toEqual([])
})

it('switches, removes and shares in the story, and draws a page once it is in view', async () => {
  await render(<Playground />)
  await layOut()
  await press('Receipt 2 of 5, PDF')
  await layOut()
  expect(screen.getByTestId('receipt-what')).toHaveTextContent('PDF · page 1 of 2 · added 12 Dec 2026')
  await press('Remove this receipt')
  await press('Remove')
  expect(screen.getByText('Receipt 1 of 4')).toBeTruthy()
  await press('Share')
  expect(screen.getByRole('button', { name: 'Preparing…' })).toBeDisabled()
  await wait(1100)
  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
})

it.each([
  ['Zoomed', Zoomed],
  ['PageToDraw', PageToDraw],
  ['LongPaper', LongPaper],
  ['FinePrint', FinePrint],
  ['WidePaper', WidePaper],
  ['PagesTogether', PagesTogether],
  ['FortyPagesNarrow', FortyPagesNarrow],
  ['RemoveQuestion', RemoveQuestion],
])('renders the %s story', async (_, Story) => {
  await render(<Story />)
  expect(talkBackStops(screen.container).length).toBeGreaterThan(0)
})
