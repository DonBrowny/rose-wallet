import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './receipts-label.stories'

const { Playground } = composeStories(stories)

it('is one heading that says how many of the five there are', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: 'Receipts, 3 of 5', role: 'header', isPressable: false }),
  ])
  expect(screen.getByText('3 of 5')).toBeTruthy()
})
