import { COFFEE_SHOT } from '@/gallery/sample-screenshots'
import { Text } from '@/ui/atoms/text/text'
import { ConfirmCard } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ExpenseScreenshotView, removeScreenshotQuestion } from './expense-screenshot-view'

const noop = () => {}

const meta = {
  title: 'Organisms/ExpenseScreenshotView',
  component: ExpenseScreenshotView,
  args: {
    image: COFFEE_SHOT.image,
    reading: COFFEE_SHOT.reading,
    amount: 480,
    onBack: noop,
    onRemove: noop,
    onCancelRemove: noop,
    onConfirmRemove: noop,
  },
  parameters: { controls: { include: ['confirmingRemove'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='expense-screenshot-frame'
        style={{ height: 780 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ExpenseScreenshotView>

export default meta

type Story = StoryObj<typeof meta>

/** The bin asks, and Remove takes the screenshot away. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [confirming, setConfirming] = useState(false)
    const [isRemoved, setRemoved] = useState(false)
    if (isRemoved) return <Text>Removed</Text>

    return (
      <ExpenseScreenshotView
        {...args}
        confirmingRemove={confirming}
        onRemove={() => setConfirming(true)}
        onCancelRemove={() => setConfirming(false)}
        onConfirmRemove={() => setRemoved(true)}
      />
    )
  },
}

/** 83. */
export const Whole: Story = {}

/** The bin asks first (84). */
export const Removing: Story = { args: { confirmingRemove: true } }

/** The question without its layer, which would hide the story from Maestro, as on a phone 360 dp wide. */
export const RemoveQuestion: Story = {
  render: ({ amount }) => (
    <View
      testID='expense-screenshot-question'
      style={storyStyles.question}
    >
      <ConfirmCard
        {...removeScreenshotQuestion(amount)}
        onClose={noop}
        onConfirm={noop}
      />
    </View>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  // 24 from the sides, as ModalLayer.
  question: {
    width: 360,
    padding: theme.spacing.xl,
  },
}))
