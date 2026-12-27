import { SEVEN_LINES, UNKNOWN } from '@/gallery/sample-spends'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './review-message.stories'

const { Playground, States } = composeStories(stories)

const HIDDEN = { includeHiddenElements: true }
const button = () => screen.queryByRole('button')
const stops = () => talkBackStops(screen.container)

/** The width of the line and of the text, as the phone would measure them. */
async function measure(room: number, text: number) {
  const layout = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 17 } } })
  await fireEvent(screen.getByTestId('message-room', HIDDEN), 'layout', layout(room))
  await fireEvent(screen.getByTestId('message-ruler', HIDDEN), 'layout', layout(text))
}

describe('ReviewMessage', () => {
  it('shows one line of the message, and all of it in place after a tap, until the next', async () => {
    await render(
      <Playground
        testID='message'
        message={SEVEN_LINES.message}
      />
    )
    expect(screen.getByText('Sent Rs.263.00…', HIDDEN).props.numberOfLines).toBe(1)
    expect(stops()).toEqual([
      expect.objectContaining({ name: 'Message, Sent Rs.263.00', role: 'button', states: ['collapsed'] }),
    ])

    await fireEvent.press(screen.getByRole('button'))
    expect(screen.queryByText('Sent Rs.263.00…', HIDDEN)).toBeNull()
    expect(screen.getByLabelText(SEVEN_LINES.message, HIDDEN)).toBeTruthy()
    expect(stops()).toEqual([
      expect.objectContaining({ name: `Message, ${SEVEN_LINES.message}`, role: 'button', states: ['expanded'] }),
    ])

    await fireEvent.press(screen.getByRole('button'))
    expect(screen.getByText('Sent Rs.263.00…', HIDDEN)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('message').props.style).minHeight).toBe(44)
  })

  it.each([
    ['starts with empty lines', '\n \n  Sent Rs.1.00\nTo A SHOP', 'Sent Rs.1.00…'],
    ['has Windows line ends', 'Sent Rs.1.00\r\nTo A SHOP', 'Sent Rs.1.00…'],
    ['ends with an empty line', 'Sent Rs.1.00 to A SHOP\n', 'Sent Rs.1.00 to A SHOP'],
  ])('finds the first line when it %s', async (_, message, line) => {
    await render(<Playground message={message} />)
    // The ruler behind it has the same words.
    expect(screen.getAllByText(line, HIDDEN)[0].props.numberOfLines).toBe(1)
  })

  it('is no button when the message fits on the line, and becomes one when it does not any more', async () => {
    await render(
      <Playground
        testID='message'
        message={UNKNOWN.message}
      />
    )
    await measure(290, 223)
    expect(button()).toBeNull()
    expect(stops()).toEqual([expect.objectContaining({ name: UNKNOWN.message, isPressable: false })])
    expect(StyleSheet.flatten(screen.getByTestId('message').props.style).minHeight).toBe(44)

    // Larger text.
    await measure(290, 291)
    expect(button()).toBeTruthy()
  })

  it('stays a button when only the first of its lines fits', async () => {
    await render(
      <Playground
        testID='message'
        message={SEVEN_LINES.message}
      />
    )
    await measure(290, 100)
    expect(button()).toBeTruthy()
  })

  it('draws each state', async () => {
    await render(<States />)
    expect(screen.getAllByText('Sent Rs.263.00…', HIDDEN)).toHaveLength(2)
  })
})
