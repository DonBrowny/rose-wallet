import { DERIVED } from '@/gallery/sample-formats'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './sample-message-card.stories'

const { Playground, States } = composeStories(stories)

describe('SampleMessageCard', () => {
  it('marks what was read in the message, and names it under it with the day', async () => {
    await render(<Playground testID='sample' />)

    expect(screen.getByLabelText(DERIVED.latest[0].body)).toBeTruthy()
    expect(screen.getByTestId('sample-message-amount')).toHaveTextContent('2,140.00')
    expect(screen.getByTestId('sample-message-merchant')).toHaveTextContent('BIGBASKET')
    expect(screen.getByText('₹2,140.00 · BIGBASKET')).toBeTruthy()
    expect(screen.getByText('Yesterday')).toBeTruthy()
  })

  it('names the amount alone without a merchant, and says when it cannot read the message', async () => {
    await render(<States />)

    expect(screen.getByText('₹1,640.00 · NYKAA RETAIL')).toBeTruthy()
    expect(screen.getByText('₹1,640.00')).toBeTruthy()
    expect(screen.getByText('Rose can’t read this message')).toBeTruthy()
    expect(screen.getByText(/^₹1,23,45,678\.90 · THE GREAT/)).toBeTruthy()
  })
})
