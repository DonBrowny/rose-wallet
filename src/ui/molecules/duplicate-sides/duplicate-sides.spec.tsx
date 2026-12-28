import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { DuplicateSides } from './duplicate-sides'
import * as stories from './duplicate-sides.stories'

const { Playground, States } = composeStories(stories)

it('is one stop for TalkBack for each side, and marks where the recorded one came from', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
    'This SMS: SUNRISE DAIRY, ₹200, 3 Mar, 5:42 PM',
    'In Rose: Chai with Ravi, ₹200, 3 Mar, Typed in',
  ])
})

it('marks one that a screenshot brought', async () => {
  const side = { merchant: 'Chai', amount: '₹200', date: '3 Mar, 5:42 PM' }
  await render(
    <DuplicateSides
      sides={[
        { ...side, title: 'This SMS' },
        { ...side, title: 'In Rose', source: 'screenshot' },
      ]}
    />
  )
  expect(screen.getByLabelText('In Rose: Chai, ₹200, 3 Mar, 5:42 PM, Read from screenshot')).toBeTruthy()
})

it('says when a side has no merchant, and gives a long name the lines asked for', async () => {
  await render(<States />)
  expect(screen.getAllByText('No merchant', { includeHiddenElements: true })).toHaveLength(2)
  const [name] = screen.getAllByText(/^The Very Long Name/, { includeHiddenElements: true })
  expect(name.props.numberOfLines).toBe(2)
})
