import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { OnboardingBudgetView } from './onboarding-budget-view'
import * as stories from './onboarding-budget-view.stories'

const { Playground, Default, OwnAmount, Largest, Smallest, SavedLarger, Narrow } = composeStories(stories)

// The slider is a GestureDetector, which needs the root the app has.
function renderInRoot(element: ReactElement) {
  return render(<GestureHandlerRootView>{element}</GestureHandlerRootView>)
}

function renderView() {
  const props = {
    budget: 60000,
    hint: '≈ ₹1,935 a day across 31 days',
    onBudgetChange: jest.fn(),
    onBack: jest.fn(),
    onContinue: jest.fn(),
    onSkip: jest.fn(),
  }
  return renderInRoot(<OnboardingBudgetView {...props} />).then(() => props)
}

describe('OnboardingBudgetView', () => {
  it('shows the step, the question, the amount and its line', async () => {
    await renderInRoot(<Default />)

    expect(screen.getByText('Step 1 of 2')).toBeTruthy()
    expect(screen.getByRole('header', { name: 'What can you spend\nthis month?' })).toBeTruthy()
    expect(screen.getByLabelText('₹60,000')).toBeTruthy()
    expect(screen.getByText('≈ ₹1,935 a day across 31 days')).toBeTruthy()
  })

  it('promises no limit per category, which is not built', async () => {
    await renderInRoot(<Default />)

    expect(screen.queryByText(/Per-category/)).toBeNull()
    expect(screen.getByText('One number is enough to start. Change it at any time from Home.')).toBeTruthy()
  })

  it.each([
    ['Continue', 'onContinue'],
    ['Skip for now', 'onSkip'],
    ['Back', 'onBack'],
  ] as const)('%s calls %s', async (name, callback) => {
    const props = await renderView()

    await fireEvent.press(screen.getByRole('button', { name }))

    expect(props[callback]).toHaveBeenCalledTimes(1)
  })

  it('passes the slider’s amount on', async () => {
    const props = await renderView()

    await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

    expect(props.onBudgetChange).toHaveBeenCalledWith(62500)
  })

  it('draws Back as an icon only, read by TalkBack as Back', async () => {
    await renderView()

    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
    expect(screen.queryByText('Back')).toBeNull()
  })

  it.each([
    ['Playground', Playground],
    ['OwnAmount', OwnAmount],
    ['Largest', Largest],
    ['Smallest', Smallest],
    ['SavedLarger', SavedLarger],
    ['Narrow', Narrow],
  ])('renders the %s story', async (_, Story) => {
    await renderInRoot(<Story />)

    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
  })
})
