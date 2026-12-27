import { MANY_MORE, MORE_OF_ONE_AMOUNT, MORE_SWIGGY, TWO_MORE } from '@/gallery/sample-more-spends'
import { NOW } from '@/gallery/sample-spends'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { MoreSpendsOffer } from '@/types/review-spend'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { MoreSpendsCard, moreSpendsActions } from './more-spends-card'

const noop = () => {}
const inList = (offer: MoreSpendsOffer) => moreSpendsActions(offer, noop, noop)

const meta = {
  title: 'Molecules/MoreSpendsCard',
  component: MoreSpendsCard,
  args: { offer: MORE_SWIGGY, now: NOW, testID: 'more' },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof MoreSpendsCard>

export default meta

type Story = StoryObj<typeof meta>

/** On the stack: its buttons are where Skip and Add are. */
export const Playground: Story = {}

/** In the list, with its buttons: one amount only, and the fewest there can be. */
export const List: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='one amount'>
        <MoreSpendsCard
          {...args}
          offer={MORE_OF_ONE_AMOUNT}
          actions={inList(MORE_OF_ONE_AMOUNT)}
        />
      </StorySection>
      <StorySection title='two'>
        <MoreSpendsCard
          {...args}
          offer={TWO_MORE}
          actions={inList(TWO_MORE)}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** 320 dp, the width of a card on a 360 dp phone: more than a hundred, with everything long. */
export const Long: Story = {
  render: (args) => (
    <StoryScroll>
      <View style={{ width: 320 }}>
        <MoreSpendsCard
          {...args}
          offer={MANY_MORE}
          actions={inList(MANY_MORE)}
        />
      </View>
    </StoryScroll>
  ),
}
