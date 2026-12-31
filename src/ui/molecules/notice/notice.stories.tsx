import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { SOURCES } from '@/theme/expense-tokens'
import type { Meta, StoryObj } from '@storybook/react-native'
import { BellOff } from 'lucide-react-native'
import { View } from 'react-native'
import { Notice } from './notice'

const noop = () => {}

const meta = {
  title: 'Molecules/Notice',
  component: Notice,
  args: {
    icon: SOURCES.sms.icon,
    title: 'Last scan was 5 days ago',
    text: 'Spends in your bank messages since then aren’t counted yet.',
    actions: [
      { label: 'Scan SMS', onPress: noop },
      { label: 'Not now', onPress: noop },
    ],
  },
  argTypes: { title: { control: 'text' }, text: { control: 'text' }, icon: { control: false } },
  parameters: { hideFullScreenButton: true },
} satisfies Meta<typeof Notice>

export default meta

type Story = StoryObj<typeof meta>

/** Two actions: a secondary and a ghost button (102). */
export const Playground: Story = {}

/** One action (116). */
export const OneAction: Story = {
  args: {
    icon: BellOff,
    title: 'Notifications are off for Rose',
    text: 'Allow them in Android settings to get reminders.',
    actions: [{ label: 'Open Android settings', onPress: noop }],
  },
}

/** The actions side by side while they fit, and under each other when they don't. */
export const Narrow: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='280 dp: side by side'>
        <View style={{ width: 280 }}>
          <Notice
            {...args}
            actions={[
              { label: 'Scan SMS', onPress: noop, testID: 'notice-wide-scan' },
              { label: 'Not now', onPress: noop, testID: 'notice-wide-later' },
            ]}
          />
        </View>
      </StorySection>
      <StorySection title='200 dp: under each other'>
        <View style={{ width: 200 }}>
          <Notice
            {...args}
            actions={[
              { label: 'Scan SMS', onPress: noop, testID: 'notice-narrow-scan' },
              { label: 'Not now', onPress: noop, testID: 'notice-narrow-later' },
            ]}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
