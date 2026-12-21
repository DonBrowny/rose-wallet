import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Landmark, MessageSquareText } from 'lucide-react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SourceMessageCard, type SourceMessageCardDetailProps } from './source-message-card'

const SMS = 'Rs.560.00 spent on ICICI Bank Card XX9876 at SUNRISE DAIRY. Avl Limit Rs 50,000.00'
const STATEMENT = 'UPI/DR/418211/BLUE TOKAI/HDFC/bluetokai@okhdfc'

const meta = {
  title: 'Molecules/SourceMessageCard',
  component: SourceMessageCard,
  args: {
    icon: MessageSquareText,
    heading: 'Parsed from this message',
    text: SMS,
    footnote: 'Kept encrypted on this phone',
  },
  argTypes: {
    heading: { control: 'text' },
    text: { control: 'text' },
    footnote: { control: 'text' },
  },
} satisfies Meta<SourceMessageCardDetailProps>

export default meta

type Story = StoryObj<SourceMessageCardDetailProps>

/** Change the props in the controls panel. Expense detail (design-handoff/html/screens/58-Expense-detail-sms.html). */
export const Playground: Story = {}

/** Both forms, for an SMS and a statement line: detail (58) and edit (59). */
export const Forms: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Detail, SMS'>
        <SourceMessageCard
          icon={MessageSquareText}
          heading='Parsed from this message'
          text={SMS}
          footnote='Kept encrypted on this phone'
        />
      </StorySection>
      <StorySection title='Detail, statement'>
        <SourceMessageCard
          icon={Landmark}
          heading='Read from this statement line'
          text={STATEMENT}
          footnote='Kept encrypted on this phone'
        />
      </StorySection>
      <StorySection title='Edit, SMS'>
        <SourceMessageCard
          form='edit'
          icon={MessageSquareText}
          title='AD-ICICIT-S'
          date='14 Dec · 9:21 AM'
          text={SMS}
          footnote='The message stays as it arrived; only this expense changes.'
        />
      </StorySection>
      <StorySection title='Edit, long sender at 320 dp'>
        <View style={storyStyles.narrow}>
          <SourceMessageCard
            form='edit'
            icon={Landmark}
            title='Bank statement · HDFC savings account statement'
            date='14 Dec'
            text={STATEMENT}
            footnote='The line stays as it was imported; only this expense changes.'
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  narrow: {
    width: 320,
  },
}))
