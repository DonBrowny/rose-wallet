import { ADDED, LONG, NOW } from '@/gallery/sample-scan'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { ScanResultView } from './scan-result-view'

const noop = () => {}

const meta = {
  title: 'Organisms/ScanResultView',
  component: ScanResultView,
  args: {
    added: ADDED,
    waiting: 3,
    now: NOW,
    onOpenExpense: noop,
    onMoveToReview: noop,
    onUndo: noop,
    onReview: noop,
    onDone: noop,
    onBack: noop,
  },
  parameters: { controls: { include: ['waiting'] }, hideFullScreenButton: true },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='scan-result-frame'
        style={{ height: 740 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ScanResultView>

export default meta

type Story = StoryObj<typeof meta>

/** Move spends to the review, until one is left. */
export const Playground: Story = {
  render: function Moved(args) {
    const [added, setAdded] = useState(args.added)
    return (
      <ScanResultView
        {...args}
        added={added}
        waiting={args.waiting + args.added.length - added.length}
        onMoveToReview={(id) => setAdded(added.length > 1 ? added.filter((expense) => expense.id !== id) : added)}
      />
    )
  },
}

export const AddedAndWaiting: Story = {}

/** 119: the scan came 12 days after the one before, and a line says that Rose can remind. */
export const OffersReminders: Story = { args: { remindersOffer: { ago: '12 days ago', onTurnOn: noop } } }

/** A format in use no longer reads its newest messages: the banner to Message formats is under the total (#283). */
export const FormatToTeach: Story = { args: { formats: { toReview: 0, toTeach: 1, onOpen: noop } } }

/** The same with formats to review, and the line about reminders under it. */
export const FormatsToTeachAndReminders: Story = {
  args: {
    formats: { toReview: 2, toTeach: 2, onOpen: noop },
    remindersOffer: { ago: '12 days ago', onTurnOn: noop },
  },
}

/** One of each. */
export const One: Story = { args: { added: ADDED.slice(0, 1), waiting: 1 } }

/** Nothing is left to review. */
export const NothingWaits: Story = { args: { added: ADDED.slice(0, 4), waiting: 0 } }

/** Some payments were in Rose already: their messages are linked to them. */
export const AddedAndAlreadyInRose: Story = { args: { alreadyInRose: 2 } }

/** That is all the scan did: there is nothing to list. */
export const OnlyAlreadyInRose: Story = { args: { added: [], alreadyInRose: 2 } }

/** One, and nothing is left to review: Undo asks nothing. */
export const OneAlreadyInRose: Story = { args: { added: [], alreadyInRose: 1, waiting: 0 } }

/** 360 dp wide: large counts, a long name and category, and a large amount. */
export const Narrow: Story = {
  args: {
    added: [LONG, ...Array.from({ length: 199 }, (_, index) => ({ ...ADDED[index % ADDED.length], id: 100 + index }))],
    alreadyInRose: 1180,
    waiting: 1240,
  },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** The line with the longest count, 360 dp wide. */
export const OffersRemindersNarrow: Story = {
  args: { ...Narrow.args, remindersOffer: { ago: 'over a year ago', onTurnOn: noop } },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, maxWidth: 360 }}>
        <Story />
      </View>
    ),
  ],
}
