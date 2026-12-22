import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { NeedsChecklist } from './needs-checklist'
import * as stories from './needs-checklist.stories'

const { Playground, States } = composeStories(stories)

describe('NeedsChecklist', () => {
  it('reads each item with whether it is done and what does it', async () => {
    await render(
      <NeedsChecklist
        testID='needs'
        items={[
          { key: 'date', label: 'Date', detail: 'Posting Date', done: true },
          { key: 'money', label: 'Money in and out', detail: 'mark Credit, or one Amount', done: false },
        ]}
      />
    )

    expect(screen.getByText('Rose needs')).toBeTruthy()
    expect(screen.getByTestId('needs-date').props.accessibilityLabel).toBe('Date, done, Posting Date')
    expect(screen.getByTestId('needs-money').props.accessibilityLabel).toBe(
      'Money in and out, not done, mark Credit, or one Amount'
    )
  })

  it('renders its stories', async () => {
    await render(<Playground />)
    expect(screen.getByText('mark Credit, or one Amount')).toBeTruthy()
    await render(<States />)
    expect(screen.getByText('Posting Date · pick the format below')).toBeTruthy()
  })
})
