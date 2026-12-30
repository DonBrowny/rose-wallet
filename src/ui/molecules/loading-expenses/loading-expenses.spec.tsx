import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './loading-expenses.stories'

const { Playground } = composeStories(stories)

it('says once that the expenses load', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: 'Loading expenses', states: ['busy'] }),
  ])
})

it('shows nothing before its delay is over', async () => {
  await render(<Playground delay={5000} />)
  expect(talkBackStops(screen.container)).toEqual([])
})
