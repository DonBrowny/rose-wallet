import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CircleAlert, MessageSquareText } from 'lucide-react-native'
import { Banner } from './banner'

function noop() {}

const meta = {
  title: 'Molecules/Banner',
  component: Banner,
  args: {
    icon: MessageSquareText,
    title: '3 messages read on-device',
    text: 'Review before they join your ledger',
    tone: 'info',
    onPress: noop,
  },
  argTypes: {
    title: { control: 'text' },
    text: { control: 'text' },
    actionLabel: { control: 'text' },
    tone: { control: 'select', options: ['info', 'danger'] },
    icon: { control: false },
    onPress: { control: false },
  },
} satisfies Meta<typeof Banner>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Info with a chevron (Home, 04) and danger with an action (Home over budget, 25). */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Info · chevron'>
        <Banner
          icon={MessageSquareText}
          title='3 messages read on-device'
          text='Review before they join your ledger'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Danger · action'>
        <Banner
          tone='danger'
          icon={CircleAlert}
          title='August’s budget is used up'
          text='₹4,300 over, with 13 days left'
          actionLabel='Adjust'
          onPress={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** An action or a chevron at the end, or nothing when the banner only tells. */
export const Ends: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Info · action'>
        <Banner
          icon={MessageSquareText}
          title='3 messages read on-device'
          text='Review before they join your ledger'
          actionLabel='Review'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Danger · chevron'>
        <Banner
          tone='danger'
          icon={CircleAlert}
          title='August’s budget is used up'
          text='₹4,300 over, with 13 days left'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Not pressable, title only'>
        <Banner
          icon={MessageSquareText}
          title='3 messages read on-device'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/**
 * Press and hold a banner: it keeps its fill and shows the Android ripple in its edge colour, inside the
 * rounded corners. A ripple only draws under a touch, so this story cannot show it without one.
 */
export const Pressed: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Info · press and hold (brandEdge ripple)'>
        <Banner
          icon={MessageSquareText}
          title='3 messages read on-device'
          text='Review before they join your ledger'
          onPress={noop}
        />
      </StorySection>
      <StorySection title='Danger · press and hold (dangerEdge ripple)'>
        <Banner
          tone='danger'
          icon={CircleAlert}
          title='August’s budget is used up'
          text='₹4,300 over, with 13 days left'
          actionLabel='Adjust'
          onPress={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}
