import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { OnboardingPage } from './onboarding-page'
import * as stories from './onboarding-page.stories'

const { Playground, LongContent } = composeStories(stories)

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID, { includeHiddenElements: true }).props.style)
}

describe('OnboardingPage', () => {
  it('draws three thin bars, done up to the step, hidden from TalkBack', async () => {
    await render(
      <OnboardingPage
        testID='page'
        step={2}
        footer={<Text>Footer</Text>}
      >
        <Text>Content</Text>
      </OnboardingPage>
    )

    const colors = [0, 1, 2].map((index) => styleOf(`page-bars-bar-${index}`).backgroundColor)
    expect(colors).toEqual([light.colors.brand, light.colors.brand, light.colors.gaugeTrack])
    expect(styleOf('page-bars-bar-0').height).toBe(2)
    expect(screen.queryByTestId('page-bars')).toBeNull()
  })

  it('puts the content in a scroll view and the actions under it', async () => {
    await render(
      <OnboardingPage
        testID='page'
        step={1}
        footer={<Text>Footer</Text>}
      >
        <Text>Content</Text>
      </OnboardingPage>
    )

    expect(screen.getByTestId('page-content')).toHaveTextContent('Content')
    expect(screen.getByTestId('page-footer')).toHaveTextContent('Footer')
    expect(styleOf('page').backgroundColor).toBe(light.colors.bgScreen)
  })

  it.each([
    ['Playground', Playground],
    ['LongContent', LongContent],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
  })
})
