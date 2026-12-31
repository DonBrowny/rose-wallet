import { FIVE_RECEIPTS, THREE_RECEIPTS } from '@/gallery/sample-receipts'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CARD_THUMB_RATIO } from '@/ui/atoms/receipt-thumb/receipt-thumb.styles'
import { ReceiptsCard } from './receipts-card'
import { CARD_PADDING, PREVIEW_GAP } from './receipts-card.styles'
import * as stories from './receipts-card.stories'

const { Playground, Forms, Narrow, Problems } = composeStories(stories)

const noop = () => {}
const heard = () => talkBackStops(screen.container).map(({ name, hint }) => (hint ? `${name}. ${hint}.` : name))
const card = (count: number, adding = 0) => (
  <ReceiptsCard
    receipts={FIVE_RECEIPTS.slice(0, count)}
    adding={adding}
    onAdd={noop}
    onOpen={noop}
  />
)

it('is one row to add a receipt while there is none (86)', async () => {
  const onAdd = jest.fn()
  await render(
    <ReceiptsCard
      receipts={[]}
      onAdd={onAdd}
      onOpen={noop}
    />
  )
  expect(heard()).toEqual(['Add a receipt'])
  await fireEvent.press(screen.getByRole('button', { name: 'Add a receipt' }))
  expect(onAdd).toHaveBeenCalledTimes(1)
})

it('says its heading, each receipt, the place to add and where they are kept, in this order (88)', async () => {
  const onAdd = jest.fn()
  const onOpen = jest.fn()
  await render(
    <ReceiptsCard
      receipts={THREE_RECEIPTS}
      onAdd={onAdd}
      onOpen={onOpen}
    />
  )
  expect(heard()).toEqual([
    'Receipts, 3 of 5',
    'Receipt 1 of 3, photo. Opens it.',
    'Receipt 2 of 3, PDF. Opens it.',
    'Receipt 3 of 3, photo. Opens it.',
    'Add a receipt. 2 more fit.',
    'Kept encrypted on this phone',
  ])
  await fireEvent.press(screen.getByRole('button', { name: 'Receipt 2 of 3, PDF' }))
  expect(onOpen).toHaveBeenCalledWith(THREE_RECEIPTS[1].id)
  await fireEvent.press(screen.getByRole('button', { name: /^Add a receipt/ }))
  expect(onAdd).toHaveBeenCalledTimes(1)
})

it('gives the ones being kept their place, and counts only those that are (89)', async () => {
  await render(card(1, 2))
  expect(heard()).toEqual([
    'Receipts, 1 of 5',
    'Receipt, photo. Opens it.',
    'Keeping 2 receipts',
    'Add a receipt. 2 more fit.',
    'Kept encrypted on this phone',
  ])
})

it('has the card from the first one that is being kept', async () => {
  await render(card(0, 1))
  expect(heard()).toEqual([
    'Receipts, 0 of 5',
    'Keeping 1 receipt',
    'Add a receipt. 4 more fit.',
    'Kept encrypted on this phone',
  ])
})

it.each([
  ['five are kept (90)', 5, 0],
  ['the last ones are being kept', 3, 2],
  ['more are being kept than fit', 4, 3],
])('has no place to add when %s', async (_, count, adding) => {
  await render(card(count, adding))
  expect(screen.queryByRole('button', { name: /^Add a receipt/ })).toBeNull()
  expect(screen.getByText('Kept encrypted on this phone. Five is the most.')).toBeTruthy()
})

it.each([1, 3, 5])('keeps five places in one row with %i receipts, each at least 44 wide at 360 dp', async (count) => {
  await render(card(count))
  const row = screen.getByTestId(`receipts-${FIVE_RECEIPTS[0].id}`).parent!
  expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'row', gap: PREVIEW_GAP })
  expect(StyleSheet.flatten(row.props.style).flexWrap).toBeUndefined()
  const places = row.children.map((place) => StyleSheet.flatten((place as typeof row).props.style).flex)
  expect(places).toEqual([1, 1, 1, 1, 1])

  // 20 beside the card on each side, and its edges.
  const width = (360 - 40 - 2 - 2 * CARD_PADDING - 4 * PREVIEW_GAP) / 5
  expect(width).toBeGreaterThanOrEqual(44)
  expect(width / CARD_THUMB_RATIO).toBeGreaterThanOrEqual(44)
})

it('adds up to five in the story, and tells which one was opened', async () => {
  await render(<Playground />)
  await fireEvent.press(screen.getByRole('button', { name: 'Add a receipt' }))
  for (let count = 1; count < 5; count += 1) {
    await fireEvent.press(screen.getByRole('button', { name: /^Add a receipt\./ }))
  }
  expect(screen.queryByRole('button', { name: /^Add a receipt/ })).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Receipt 3 of 5, PDF' }))
  expect(screen.getByText(`Opened ${FIVE_RECEIPTS[2].id}`)).toBeTruthy()
})

it.each([
  ['Forms', Forms],
  ['Narrow', Narrow],
  ['Problems', Problems],
])('renders the %s story', async (_, Story) => {
  await render(<Story />)
  expect(screen.toJSON()).toBeTruthy()
})
