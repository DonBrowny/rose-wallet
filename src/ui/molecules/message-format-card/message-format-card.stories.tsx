import { BILL, CARD, CASH, CREDIT, DEBIT, LONG, NOW, WALLET } from '@/gallery/sample-formats'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MessageFormatCard } from './message-format-card'

const meta = {
  title: 'Molecules/MessageFormatCard',
  component: MessageFormatCard,
  args: { format: DEBIT, now: NOW, onPress: () => {} },
} satisfies Meta<typeof MessageFormatCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Needs review shows its latest message; In use and Ignored show the template. */
export const Statuses: Story = {
  render: (args) => (
    <StoryScroll>
      {[DEBIT, CARD, CREDIT].map((format) => (
        <MessageFormatCard
          key={format.id}
          {...args}
          format={format}
        />
      ))}
    </StoryScroll>
  ),
}

/** The icon comes from the words of the format: cash, wallet and bill. Statuses has sent, card and received. */
export const Kinds: Story = {
  render: (args) => (
    <StoryScroll>
      {[CASH, WALLET, BILL].map((format) => (
        <MessageFormatCard
          key={format.id}
          {...args}
          format={format}
        />
      ))}
    </StoryScroll>
  ),
}

/** Long names and large counts at 320 dp, the width of a card on a 360 dp phone; and a format with no messages. */
export const Edges: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='Long, 320 dp'>
        <View style={storyStyles.narrow}>
          <MessageFormatCard
            {...args}
            format={LONG}
          />
        </View>
      </StorySection>
      <StorySection title='No messages on this phone'>
        <MessageFormatCard
          {...args}
          format={{ id: 9, status: 'needs-review', template: DEBIT.template, messages: 0 }}
        />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  narrow: {
    width: 320,
  },
}))
