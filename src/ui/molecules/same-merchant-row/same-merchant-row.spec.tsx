import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './same-merchant-row.stories'

const { Playground, Confirmed } = composeStories(stories)

it('asks whether it is the merchant Rose knows', async () => {
  await render(<Playground />)

  expect(screen.getByText('Same as Sunrise Dairy?')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Merge' })).toBeTruthy()
})

it('says that it is, once the user has', async () => {
  await render(<Confirmed />)

  expect(screen.getByText('Same as Sunrise Dairy')).toBeTruthy()
})
