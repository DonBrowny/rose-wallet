import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { Coachmark } from './coachmark'

const noop = () => {}

const meta = {
  title: 'Molecules/Coachmark',
  component: Coachmark,
  args: {
    title: 'About message formats',
    text: 'Each card groups bank SMS that share one layout. Teach Rose to read one, and every message like it is read the same way.',
    step: 1,
    steps: 2,
    nextLabel: 'Next',
    side: 'below',
    arrowLeft: 60,
    onNext: noop,
    onSkip: noop,
  },
  argTypes: { side: { control: 'select', options: ['below', 'above'] } },
} satisfies Meta<typeof Coachmark>

export default meta

type Story = StoryObj<typeof meta>

/** 63's tip. */
export const Playground: Story = {}

/** 64's tip, over its element. */
const LAST = {
  title: 'Add an expense',
  text: 'Tap + to type one in: cash, a split bill, anything the bank doesn’t message you about.',
  step: 2,
  nextLabel: 'Got it',
  side: 'above',
  arrowLeft: 240,
} as const

/** Under and over its element, pressed, 320 wide (a screen of 360), and with less room than its text needs. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='below its element'>
        <Coachmark {...args} />
      </StorySection>
      <StorySection title='above its element, the last step'>
        <Coachmark
          {...args}
          {...LAST}
        />
      </StorySection>
      <StorySection title='pressed'>
        <Coachmark
          {...args}
          text='Each card groups bank SMS that share one layout.'
          showPressed
        />
      </StorySection>
      <StorySection title='320 wide, little room: the text scrolls'>
        <View style={{ width: 320 }}>
          <Coachmark
            {...args}
            style={{ maxHeight: 130 }}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
