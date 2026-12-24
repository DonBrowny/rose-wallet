import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './sms-access-banner.stories'

const { Playground } = composeStories(stories)

describe('SmsAccessBanner', () => {
  it('says SMS access is off and calls the handler of each button', async () => {
    const onAllow = jest.fn()
    const onDismiss = jest.fn()
    await render(
      <Playground
        onAllow={onAllow}
        onDismiss={onDismiss}
      />
    )
    expect(screen.getByText('Rose isn’t reading your bank SMS')).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'Allow SMS access' }))
    expect(onAllow).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('has TalkBack say how many more notices there are, after its own text', async () => {
    const { rerender } = await render(<Playground />)
    const text = () => talkBackStops(screen.container)[0].name
    const alone = text()
    expect(alone).toMatch(/^Rose isn’t reading your bank SMS, Expenses .* from your messages\.$/)

    await rerender(<Playground moreNotices={2} />)
    expect(text()).toBe(`${alone} 2 more notices`)
    await rerender(<Playground moreNotices={1} />)
    expect(text()).toBe(`${alone} 1 more notice`)
  })
})
