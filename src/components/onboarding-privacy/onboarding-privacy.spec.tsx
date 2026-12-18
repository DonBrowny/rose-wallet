import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { OnboardingPrivacy } from './onboarding-privacy'

describe('OnboardingPrivacy', () => {
  it('renders static content', async () => {
    const { getByText } = await render(<OnboardingPrivacy />)
    expect(getByText('Privacy & Data Security')).toBeTruthy()
  })

  it('opens and closes the SMS info overlay', async () => {
    const { getByText, queryByText } = await render(<OnboardingPrivacy />)

    expect(queryByText('Why we need SMS access')).toBeNull()

    await fireEvent.press(getByText('know why we read your SMS?'))
    expect(getByText('Why we need SMS access')).toBeTruthy()

    await fireEvent.press(getByText('Got it'))
    expect(queryByText('Why we need SMS access')).toBeNull()
  })
})
