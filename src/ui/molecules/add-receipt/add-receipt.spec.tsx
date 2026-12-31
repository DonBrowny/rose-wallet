import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AddReceiptTile } from './add-receipt'
import * as stories from './add-receipt.stories'

const { Playground, States } = composeStories(stories)

it('is one dashed row, 48 high, with no fill (86)', async () => {
  const onPress = jest.fn()
  await render(<Playground onPress={onPress} />)

  const row = screen.getByRole('button', { name: 'Add a receipt' })
  expect(row).toHaveStyle({ minHeight: 48, borderStyle: 'dashed', borderColor: light.colors.lineStrong })
  expect(row).not.toHaveStyle({ backgroundColor: light.colors.surface1 })
  expect(screen.getByText('Add a receipt')).toHaveStyle({ color: light.colors.brandLink })
  expect(screen.queryByText('Optional')).toBeNull()
  await fireEvent.press(row)
  expect(onPress).toHaveBeenCalledTimes(1)
})

it('says that it is optional on a new expense (96)', async () => {
  await render(<Playground optional />)
  expect(screen.getByText('Optional')).toBeTruthy()
  expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual(['Add a receipt, optional'])
})

it.each([
  [2, 'Add a receipt. 2 more fit.'],
  [1, 'Add a receipt. 1 more fits.'],
])('says beside %i free places how many fit', async (room, name) => {
  const onPress = jest.fn()
  await render(
    <AddReceiptTile
      size='square'
      room={room}
      onPress={onPress}
    />
  )
  await fireEvent.press(screen.getByRole('button', { name }))
  expect(onPress).toHaveBeenCalledTimes(1)
})

it('renders its states', async () => {
  await render(<States />)
  expect(screen.getAllByRole('button')).toHaveLength(6)
})
