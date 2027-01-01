import { FIVE_RECEIPTS, THREE_RECEIPTS } from '@/gallery/sample-receipts'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { ReceiptProblem } from '@/types/receipt'
import { Text } from '@/ui/atoms/text/text'
import { Toast } from '@/ui/molecules/toast/toast'
import { receiptProblemToast } from '@/utils/receipt/receipt-words'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ReceiptsCard } from './receipts-card'

const noop = () => {}

const meta = {
  title: 'Molecules/ReceiptsCard',
  component: ReceiptsCard,
  args: { receipts: THREE_RECEIPTS, adding: 0, onAdd: noop, onOpen: noop },
  parameters: { controls: { include: ['adding'] } },
} satisfies Meta<typeof ReceiptsCard>

export default meta

type Story = StoryObj<typeof meta>

/** Each tap on the place to add keeps one more, up to five; the line says which one was opened. */
export const Playground: Story = {
  render: function PlaygroundStory({ adding }) {
    const [count, setCount] = useState(0)
    const [opened, setOpened] = useState<number | null>(null)

    return (
      <StoryScroll>
        <ReceiptsCard
          receipts={FIVE_RECEIPTS.slice(0, count)}
          adding={adding}
          onAdd={() => setCount(count + 1)}
          onOpen={setOpened}
        />
        <Text testID='receipts-story-opened'>{opened === null ? 'None opened' : `Opened ${opened}`}</Text>
      </StoryScroll>
    )
  },
}

/** None (86), one, three (88), while two are being kept (89), and five (90). */
export const Forms: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='none (86)'>
        <ReceiptsCard
          {...args}
          receipts={[]}
        />
      </StorySection>
      <StorySection title='three (88)'>
        <ReceiptsCard {...args} />
      </StorySection>
      <StorySection title='being kept (89)'>
        <ReceiptsCard
          {...args}
          receipts={THREE_RECEIPTS.slice(0, 1)}
          adding={2}
        />
      </StorySection>
      <StorySection title='five (90)'>
        <ReceiptsCard
          {...args}
          receipts={FIVE_RECEIPTS}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** In the 320 dp a phone of 360 dp leaves: the first ones being kept, one not read yet, and five in one row. */
export const Narrow: Story = {
  render: (args) => (
    <StoryScroll>
      <View style={storyStyles.narrow}>
        <ReceiptsCard
          {...args}
          receipts={[]}
          adding={2}
        />
        <ReceiptsCard
          {...args}
          receipts={[THREE_RECEIPTS[0], { ...THREE_RECEIPTS[1], image: null }]}
        />
        <ReceiptsCard
          {...args}
          receipts={FIVE_RECEIPTS.slice(0, 3)}
          adding={2}
        />
        <ReceiptsCard
          {...args}
          receipts={FIVE_RECEIPTS}
        />
      </View>
    </StoryScroll>
  ),
}

const PROBLEMS: ReceiptProblem[] = [
  { kind: 'too-large', count: 1 },
  { kind: 'too-large', count: 2 },
  { kind: 'unsupported', count: 1 },
  { kind: 'locked', count: 1 },
  { kind: 'unreadable', count: 1 },
  { kind: 'too-many', room: 2, kept: 2 },
  { kind: 'phone-full', count: 1 },
  { kind: 'no-camera' },
  { kind: 'not-removed' },
  { kind: 'not-shared' },
]

/** What Rose says when a receipt can't be kept, removed or shared (91). */
export const Problems: Story = {
  render: () => (
    <View style={storyStyles.problems}>
      {PROBLEMS.map((problem) => {
        const toast = receiptProblemToast(problem)
        return (
          <Toast
            key={toast.message}
            {...toast}
          />
        )
      })}
    </View>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  narrow: {
    width: 320,
    gap: theme.spacing.md,
  },
  problems: {
    gap: theme.spacing.xs,
  },
}))
