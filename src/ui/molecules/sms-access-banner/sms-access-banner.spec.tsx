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
})
