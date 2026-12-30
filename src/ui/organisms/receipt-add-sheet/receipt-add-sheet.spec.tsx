import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './receipt-add-sheet.stories'

const { Playground, Open, NoCamera } = composeStories(stories)
const TIP = 'Stays on this phone. Rose sees only what you pick, and keeps it encrypted with the expense.'
const sheet = () => talkBackStops(screen.getByTestId('receipt-add-sheet')).map(({ name }) => name)

it('has the limit beside its label, two ways with no second line, and what stays on the phone (87)', async () => {
  await render(<Open />)
  expect(sheet()).toEqual(['Add a receipt', 'Up to 50 MB each', 'Take a photo', 'Choose files', TIP])
  expect(screen.getByRole('header', { name: 'Add a receipt' })).toBeTruthy()
})

it('leaves the photo out on a phone with no camera app', async () => {
  await render(<NoCamera />)
  expect(sheet()).toEqual(['Add a receipt', 'Up to 50 MB each', 'Choose files', TIP])
})

it.each([
  ['Take a photo', 'A photo'],
  ['Choose files', 'Files'],
])('calls back for "%s"', async (name, last) => {
  await render(<Playground />)
  await fireEvent.press(screen.getByRole('button', { name: 'Open the sheet' }))
  await fireEvent.press(screen.getByRole('button', { name }))
  expect(screen.getByTestId('receipt-story-last')).toHaveTextContent(last)
  expect(screen.queryByTestId('receipt-add-sheet')).toBeNull()
})
