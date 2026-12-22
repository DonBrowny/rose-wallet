import { perDayHint } from '@/ui/organisms/budget-input/budget-input'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { OnboardingBudgetView } from './onboarding-budget-view'

const noop = () => {}

const meta = {
  title: 'Organisms/OnboardingBudgetView',
  component: OnboardingBudgetView,
  // 02-Onboarding-budget: ₹60,000 over a month of 31 days.
  args: {
    budget: 60000,
    hint: perDayHint(60000, 31),
    onBudgetChange: noop,
    onBack: noop,
    onContinue: noop,
    onSkip: noop,
  },
  parameters: { controls: { include: ['budget', 'hint'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='onboarding-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof OnboardingBudgetView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Move the slider or tap a preset: the amount and the line follow. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [budget, setBudget] = useState(args.budget)

    return (
      <OnboardingBudgetView
        {...args}
        budget={budget}
        hint={perDayHint(budget, 31)}
        onBudgetChange={setBudget}
      />
    )
  },
}

/** ₹60,000, the preset it matches selected (02). */
export const Default: Story = {}

/** An amount no preset matches: no chip selected. */
export const OwnAmount: Story = { args: { budget: 72500, hint: perDayHint(72500, 31) } }

/** The largest amount the slider sets, in February. */
export const Largest: Story = { args: { budget: 200000, hint: perDayHint(200000, 28) } }

/** The smallest amount the slider sets. */
export const Smallest: Story = { args: { budget: 10000, hint: perDayHint(10000, 30) } }

/** A budget saved earlier, larger than the slider goes (onboarding shown again from Settings). */
export const SavedLarger: Story = { args: { budget: 1250000, hint: perDayHint(1250000, 31) } }

/** On a phone 360 dp wide: the presets in two columns. */
export const Narrow: Story = { decorators: [narrow] }

const storyStyles = StyleSheet.create({
  frame: {
    height: 780,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
