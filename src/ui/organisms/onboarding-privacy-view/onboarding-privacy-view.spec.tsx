import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { OnboardingPrivacyView } from './onboarding-privacy-view'
import * as stories from './onboarding-privacy-view.stories'

const { Playground, AsksForSms, SmsAllowed, Starting, Narrow } = composeStories(stories)

describe('OnboardingPrivacyView', () => {
  it('says what Rose Wallet does with the data, in the agreed wording', async () => {
    await render(<AsksForSms />)

    expect(screen.getByRole('header', { name: 'Nothing\nleaves this\nphone.' })).toBeTruthy()
    expect(
      screen.getByText(
        /Messages and payment screenshots are read on this phone\. They and your receipts are stored encrypted\./
      )
    ).toBeTruthy()
    expect(screen.getByText(/Export it as a CSV file or delete it at any moment\./)).toBeTruthy()
    expect(screen.getByText('No internet permission requested')).toBeTruthy()
    expect(screen.getByText('No analytics, no crash reporting, no ads')).toBeTruthy()
    expect(screen.getByText('Stored only on this phone — yours to export or wipe')).toBeTruthy()
  })

  it('says SMS access is asked for next only while it is not allowed', async () => {
    await render(<AsksForSms />)
    expect(screen.getByTestId('onboarding-sms-note')).toHaveTextContent(/Android may ask you to let Rose read your SMS/)

    await render(<SmsAllowed />)
    expect(screen.queryByTestId('onboarding-sms-note')).toBeNull()
  })

  it('starts the setup', async () => {
    const onStart = jest.fn()
    await render(
      <OnboardingPrivacyView
        smsNote
        onStart={onStart}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Set up in 30 seconds' }))

    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('turns the button off while the SMS prompt is open', async () => {
    await render(<Starting />)

    expect(screen.getByRole('button', { name: 'Set up in 30 seconds' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })
  })

  it.each([
    ['Playground', Playground],
    ['SmsAllowed', SmsAllowed],
    ['Narrow', Narrow],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByRole('button', { name: 'Set up in 30 seconds' })).toBeTruthy()
  })
})
