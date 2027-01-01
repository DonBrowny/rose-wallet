import { LONG, NOW, TO_TAG } from '@/gallery/sample-formats'
import { useExampleTagging } from '@/hooks/use-example-tagging'
import type { FormatMessage } from '@/types/message-format'
import { messageWords, prefillTags, type ExampleTags } from '@/utils/message-format/example-tags'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { FormatTaggingView, type FormatTaggingViewProps } from './format-tagging-view'

const noop = () => {}

const EXAMPLES = TO_TAG.latest.map(({ body, date, sender }) => ({ body, date, sender }))
const FIRST = EXAMPLES[0].body
const at = (text: string) => messageWords(FIRST).findIndex((word) => word.text === text)

/** What the app read from a message, tagged. */
function readTags({ body, amount, merchant }: FormatMessage): ExampleTags {
  return prefillTags(body, messageWords(body), { amount, merchant })
}

const CHECKED = readTags(TO_TAG.latest[0])

const meta = {
  title: 'Organisms/FormatTaggingView',
  component: FormatTaggingView,
  args: {
    format: TO_TAG,
    examples: EXAMPLES,
    index: 0,
    tags: {},
    active: 'amount',
    now: NOW,
    onRetry: noop,
    onBack: noop,
    onTapWord: noop,
    onPick: noop,
    onNext: noop,
    onNotExpense: noop,
  },
  parameters: { controls: { include: ['index', 'active', 'saving', 'approveProblem', 'failed', 'gone'] } },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='format-tagging-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof FormatTaggingView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The first step (17): nothing tagged, the amount to tap. */
export const AmountStep: Story = {}

/** The amount is tagged; the first word of the merchant is tapped. */
export const MerchantStep: Story = {
  args: { tags: { amount: at('Rs.480.00'), merchant: { from: at('BLUE'), to: at('BLUE') } }, active: 'merchant' },
}

/** The next word joined the merchant. */
export const MerchantJoined: Story = {
  args: { tags: CHECKED, active: 'merchant' },
}

/** What the app read is tagged: one tap on Next if it is right. */
export const Checked: Story = {
  args: { tags: CHECKED, active: undefined },
}

/** A done row picked again: the next tap moves the amount. */
export const PickedAgain: Story = {
  args: { tags: CHECKED, active: 'amount' },
}

/** The last example: Approve. */
export const LastExample: Story = {
  args: { index: 2, tags: readTags(TO_TAG.latest[2]), active: undefined },
}

/** Approval is running. */
export const Approving: Story = {
  args: { ...LastExample.args, saving: true },
}

/** Approval failed: the taps stay, and the screen says so above the buttons. */
export const ApproveFailed: Story = {
  args: { ...LastExample.args, approveProblem: 'failed' },
}

/** Redo of a format in use: no "Not an expense", because Stop using does that. */
export const InUse: Story = {
  args: { format: { ...TO_TAG, status: 'approved' }, tags: CHECKED, active: undefined, onNotExpense: undefined },
}

/** A format with one message on the phone. */
export const OneExample: Story = {
  args: { examples: EXAMPLES.slice(0, 1), tags: CHECKED, active: undefined },
}

/** None of the format's messages are on the phone: it can still be ignored. */
export const NoMessages: Story = {
  args: { examples: [] },
}

/** Loading the format. */
export const Loading: Story = {
  args: { format: undefined },
}

/** The format could not be loaded. */
export const LoadFailed: Story = {
  args: { format: undefined, failed: true },
}

/** The format no longer exists: only Back. */
export const Gone: Story = {
  args: { format: undefined, gone: true },
}

const UPI = 'Rs.250.00 debited from A/c XX4412 to VPA swiggy@ybl(UPI Ref No 412345678901). Not you? Call 18002586161'

/** Words joined by punctuation are tapped apart: the merchant is "swiggy@ybl", without "(UPI". */
export const JoinedWords: Story = {
  args: {
    examples: [{ ...EXAMPLES[0], body: UPI }],
    tags: prefillTags(UPI, messageWords(UPI), { amount: 250, merchant: 'swiggy@ybl' }),
    active: undefined,
  },
}

/** A long sender, a merchant and a web address wider than the message, and a large amount. */
export const LongMessage: Story = {
  args: {
    format: { ...LONG, status: 'needs-review' },
    examples: LONG.latest.map(({ body, date, sender }) => ({ body, date, sender })),
    tags: readTags(LONG.latest[0]),
    active: undefined,
  },
}

/** On a 360 dp wide screen. */
export const Narrow: Story = {
  args: LongMessage.args,
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** Approve refused it: Rose would read another merchant in example 2. It is open, with its taps (#278). */
export const WouldReadOtherMerchant: Story = {
  args: {
    index: 1,
    tags: readTags({ ...TO_TAG.latest[1], merchant: 'AMAZON' }),
    active: undefined,
    approveProblem: { kind: 'wrong', field: 'merchant', example: 1, tagged: 'AMAZON', read: 'AMAZON PAY INDIA' },
  },
}

const WITH_BALANCE =
  'HDFC Bank: Rs.1,299.00 debited from a/c XX4412 on 17-08-26 to AMAZON PAY INDIA. Avl Bal Rs.24,310.00. Not you? Call 18002586161'

/** Approve refused it: the balance is tagged as the amount of example 2, and Rose would read the amount spent. */
export const WouldReadOtherAmount: Story = {
  args: {
    examples: EXAMPLES.map((example, at) => (at === 1 ? { ...example, body: WITH_BALANCE } : example)),
    index: 1,
    tags: prefillTags(WITH_BALANCE, messageWords(WITH_BALANCE), { amount: 24310, merchant: 'AMAZON PAY INDIA' }),
    active: undefined,
    approveProblem: { kind: 'wrong', field: 'amount', example: 1, tagged: 24310, read: 1299 },
  },
}

/** Approve refused it: fewer than half of the examples are read, and example 2 not at all. */
export const CantRead: Story = {
  args: {
    index: 1,
    tags: readTags(TO_TAG.latest[1]),
    active: undefined,
    approveProblem: { kind: 'unread', examples: [1, 2] },
  },
}

/** A refusal with a long merchant: the banner grows, and the message still scrolls above it. */
export const WouldReadLongName: Story = {
  args: {
    ...LongMessage.args,
    tags: readTags({ ...LONG.latest[0], merchant: 'THE GREAT INDIAN GROCERY AND GENERAL STORES' }),
    approveProblem: {
      kind: 'wrong',
      field: 'merchant',
      example: 0,
      tagged: 'THE GREAT INDIAN GROCERY AND GENERAL STORES',
      read: LONG.latest[0].merchant!,
    },
  },
}

/** Tag the three examples by tapping. Approve fails here, to show that the taps stay. */
export const Interactive: Story = {
  render: (args) => <InteractiveTagging {...args} />,
}

function InteractiveTagging(args: FormatTaggingViewProps) {
  const tagging = useExampleTagging(
    TO_TAG.latest.map((message, index) => (index === 0 ? { body: message.body } : message))
  )
  const [approveProblem, setApproveProblem] = useState<'failed'>()
  const isLast = tagging.index === EXAMPLES.length - 1

  return (
    <FormatTaggingView
      {...args}
      index={tagging.index}
      tags={tagging.tags}
      active={tagging.active}
      approveProblem={approveProblem}
      onBack={tagging.back}
      onTapWord={tagging.tap}
      onPick={tagging.pick}
      onNext={isLast ? () => setApproveProblem('failed') : tagging.next}
    />
  )
}
