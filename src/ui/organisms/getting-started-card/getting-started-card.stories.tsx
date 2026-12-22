import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { GettingStartedCard } from './getting-started-card'

const noop = () => {}

const meta = {
  title: 'Organisms/GettingStartedCard',
  component: GettingStartedCard,
  args: {
    formatsReviewed: 1,
    expensesAdded: 2,
    onStartFormats: noop,
    onStartExpenses: noop,
    onSkip: noop,
    onClose: noop,
  },
  parameters: { controls: { include: ['formatsReviewed', 'expensesAdded'] } },
} satisfies Meta<typeof GettingStartedCard>

export default meta

type Story = StoryObj<typeof meta>

/** 62: one task done, one under way. */
export const Playground: Story = {}

/** A new user. */
export const NothingDone: Story = { args: { formatsReviewed: 0, expensesAdded: 0 } }

/** The other task done first. */
export const FormatsDone: Story = { args: { formatsReviewed: 2, expensesAdded: 1 } }

/** 65, with more done than asked for. */
export const AllDone: Story = { args: { formatsReviewed: 3, expensesAdded: 12 } }

const narrow: Story['decorators'] = [
  (Story) => (
    <View style={{ width: 320 }}>
      <Story />
    </View>
  ),
]

/** On a screen 360 dp wide, whose card is 320. */
export const Narrow: Story = { args: { expensesAdded: 0 }, decorators: narrow }

export const AllDoneNarrow: Story = { args: AllDone.args, decorators: narrow }
