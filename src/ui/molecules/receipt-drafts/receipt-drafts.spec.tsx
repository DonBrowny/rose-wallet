import { FIVE_RECEIPTS } from '@/gallery/sample-receipts'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { PRESSED_OPACITY } from '@/ui/atoms/button/button.styles'
import { SQUARE_THUMB } from '@/ui/atoms/receipt-thumb/receipt-thumb.styles'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { DRAFT_GAP } from './receipt-drafts.styles'
import * as stories from './receipt-drafts.stories'

const { Playground, Forms } = composeStories(stories)
const heard = () => talkBackStops(screen.container).map(({ name }) => name)

it('is the optional row while there is none (96)', async () => {
  const onAdd = jest.fn()
  await render(
    <Playground
      receipts={[]}
      onAdd={onAdd}
    />
  )
  expect(heard()).toEqual(['Add a receipt, optional'])
  await fireEvent.press(screen.getByRole('button'))
  expect(onAdd).toHaveBeenCalledTimes(1)
})

it('takes off the receipt whose cross is tapped, with no question (97)', async () => {
  const onTakeOff = jest.fn()
  await render(<Playground onTakeOff={onTakeOff} />)
  expect(heard()).toEqual([
    'Receipts, 2 of 5',
    'Receipt 1 of 2, photo',
    'Take off receipt 1',
    'Receipt 2 of 2, photo',
    'Take off receipt 2',
    'Add a receipt. 3 more fit.',
  ])
  await fireEvent.press(screen.getByRole('button', { name: 'Take off receipt 2' }))
  expect(onTakeOff).toHaveBeenCalledWith(3)
})

it('draws the cross as a disc in a target of 44, which does not reach the next one', async () => {
  await render(<Playground />)
  const cross = screen.getByRole('button', { name: 'Take off receipt 1' })
  expect(cross).toHaveStyle({ width: 44, height: 44, top: -6, right: -6 })
  // The next preview starts 8 after this one, and its own target 18 into it.
  expect(SQUARE_THUMB.width + DRAFT_GAP).toBeGreaterThanOrEqual(44)
  const disc = StyleSheet.flatten((cross.children[0] as typeof cross).props.style)
  expect(disc).toMatchObject({
    width: 24,
    borderWidth: 2,
    borderColor: light.colors.bgScreen,
    backgroundColor: light.colors.textPrimary,
  })
})

it('dims the cross under a finger', async () => {
  await render(<Playground />)
  const cross = screen.getByRole('button', { name: 'Take off receipt 1' })
  const opacity = () => StyleSheet.flatten((cross.children[0] as typeof cross).props.style).opacity
  expect(opacity()).toBe(1)
  await fireEvent(cross, 'responderGrant', {
    persist: () => {},
    currentTarget: { measure: () => {} },
    nativeEvent: { pageX: 0, pageY: 0, timestamp: 0 },
  })
  expect(opacity()).toBe(PRESSED_OPACITY)
})

it('gives one that is being made ready its place', async () => {
  await render(<Playground adding={1} />)
  expect(heard().slice(-2)).toEqual(['Keeping 1 receipt', 'Add a receipt. 2 more fit.'])
})

it('has no place to add after five, which fit in one row at 360 dp', async () => {
  await render(<Playground receipts={FIVE_RECEIPTS} />)
  expect(screen.queryByRole('button', { name: /^Add a receipt/ })).toBeNull()
  expect(5 * SQUARE_THUMB.width + 4 * DRAFT_GAP).toBeLessThanOrEqual(360 - 40)
})

it('renders its forms', async () => {
  await render(<Forms />)
  expect(screen.getByText('5 of 5')).toBeTruthy()
})
