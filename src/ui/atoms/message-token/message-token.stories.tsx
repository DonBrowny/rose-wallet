import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MessageToken } from './message-token'
import { tagMessage, type MessagePart } from './message-token.styles'

// Messages from the Atoms board and design-handoff/html/screens (13, 16, 18).
const BOARD = tagMessage('HDFC Bank: Rs.480.00 debited from a/c XX4412 to BLUE TOKAI. Ref 55210934', {
  amount: '480.00',
  merchant: 'BLUE TOKAI',
})

const DERIVED = tagMessage(
  'HDFC Bank: Rs 2,140.00 spent on Card XX8891 at BIGBASKET on 17-08-26. Avl bal Rs 41,220.10',
  { amount: '2,140.00', merchant: 'BIGBASKET' }
)

const UNTAGGED = tagMessage(
  'HDFC Bank: Rs.642.00 debited from a/c XX4412 on 18-08-26 to SWIGGY INSTAMART. Ref 55219980.',
  {}
)

const LINES = tagMessage('Txn of INR 1,299.00 on ICICI Card XX0042\nat AMAZON PAY.\n\nNot you? Call 1800 1080', {
  amount: '1,299.00',
  merchant: 'AMAZON PAY',
})

const TEMPLATE: MessagePart[] = [
  { text: 'HDFC Bank: Rs ' },
  { text: 'Amount', tag: 'amount' },
  { text: ' spent on Card ' },
  { text: 'any value', tag: 'any' },
  { text: ' at ' },
  { text: 'Merchant', tag: 'merchant' },
  { text: '. Avl bal Rs ' },
  { text: 'any value', tag: 'any' },
]

const LONG_MERCHANT = 'THE GREAT INDIAN GROCERY AND GENERAL STORES PRIVATE LIMITED KORAMANGALA'
const LONG = tagMessage(
  `Rs.480.00 paid to ${LONG_MERCHANT}. Not you? https://example.com/report/a-payment-you-did-not-make/480`,
  { amount: '480.00', merchant: LONG_MERCHANT }
)

const meta = {
  title: 'Atoms/MessageToken',
  component: MessageToken,
  args: {
    parts: BOARD,
    well: true,
  },
  argTypes: {
    parts: { control: false },
    well: { control: 'boolean' },
  },
} satisfies Meta<typeof MessageToken>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A format's template (16, 18): named slots with an edge, "any value" without a fill. */
export const Template: Story = { args: { parts: TEMPLATE, template: true } }

/** A merchant and a web address wider than the message wrap inside it. */
export const LongWords: Story = { args: { parts: LONG } }

/** Tagged and untagged messages in the well, and a message on a card without one. */
export const Messages: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Amount and merchant tagged'>
        <MessageToken parts={BOARD} />
      </StorySection>
      <StorySection title='Tagged, longer'>
        <MessageToken parts={DERIVED} />
      </StorySection>
      <StorySection title='Nothing tagged'>
        <MessageToken parts={UNTAGGED} />
      </StorySection>
      <StorySection title='New lines'>
        <MessageToken parts={LINES} />
      </StorySection>
      <StorySection title='On a card, no well'>
        <Surface style={storyStyles.card}>
          <MessageToken
            parts={DERIVED}
            well={false}
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  card: {
    paddingVertical: 12,
    paddingHorizontal: 13,
  },
}))
