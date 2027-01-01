import { BILL, CARD, CASH, CREDIT, DEBIT, LONG, NO_KIND, NOW, STOPPED, WALLET } from '@/gallery/sample-formats'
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

/** The title and the icon come from the words of the format: cash, wallet, bill. Statuses has the other three. */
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

/** In use, and its three newest messages are in words it can't read: the line under the message says so (#283). */
export const StoppedReading: Story = {
  render: (args) => (
    <StoryScroll>
      <MessageFormatCard
        {...args}
        format={STOPPED}
      />
      <StorySection title='320 dp'>
        <View style={storyStyles.narrow}>
          <MessageFormatCard
            {...args}
            format={STOPPED}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** Long names and large counts at 320 dp, the width of a card on a 360 dp phone; no kind; and no messages. */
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
      <StorySection title='No kind: the name of the sender, 320 dp'>
        <View style={storyStyles.narrow}>
          <MessageFormatCard
            {...args}
            format={NO_KIND}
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
