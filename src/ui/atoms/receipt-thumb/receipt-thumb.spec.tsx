import { INVOICE, LONG_BILL, WIDE_TICKET } from '@/gallery/sample-receipts'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ReceiptThumb } from './receipt-thumb'
import * as stories from './receipt-thumb.stories'

const { Playground, Sizes } = composeStories(stories)
const hidden = { includeHiddenElements: true }
const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style)

it('shows the paper in its own colours, and a PDF says that it is one', async () => {
  await render(
    <ReceiptThumb
      {...INVOICE.receipt}
      size='square'
      testID='thumb'
    />
  )
  const image = screen.getByTestId('thumb-image', hidden)
  expect(image.props.source).toEqual({ uri: INVOICE.receipt.image?.uri })
  expect(image.props.tintColor).toBeUndefined()
  expect(screen.getByText('PDF', hidden)).toHaveStyle({ color: light.colors.bgScreen })
})

it.each([
  ['a long paper shows its top', LONG_BILL, { width: '100%', aspectRatio: 1 / 6 }],
  ['a wide one its middle', WIDE_TICKET, { height: '100%', aspectRatio: 3 }],
])('fills its frame: %s', async (_, { receipt }, style) => {
  await render(
    <ReceiptThumb
      {...receipt}
      size='strip'
      testID='thumb'
    />
  )
  expect(styleOf('thumb-image')).toMatchObject(style)
  expect(styleOf('thumb')).toMatchObject({ width: 44, height: 58, alignItems: 'center', overflow: 'hidden' })
})

it('is a skeleton until its picture is read', async () => {
  await render(
    <ReceiptThumb
      kind='pdf'
      image={null}
      size='square'
      testID='thumb'
    />
  )
  expect(screen.queryByTestId('thumb-image', hidden)).toBeNull()
  expect(screen.queryByText('PDF', hidden)).toBeNull()
  expect(styleOf('thumb').backgroundColor).toBe(light.colors.skeleton)
})

it('says nothing itself', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container)).toEqual([])
})

it('renders each size', async () => {
  await render(<Sizes />)
  expect(screen.getAllByText('PDF', hidden)).toHaveLength(6)
})
