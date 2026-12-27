import { LONG, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { CategoryHeading } from './category-heading'

const meta = {
  title: 'Molecules/CategoryHeading',
  component: CategoryHeading,
  args: { category: SWIGGY.category, size: 46 },
} satisfies Meta<typeof CategoryHeading>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Both tiles, a category Rose does not know, and a long name in the width of a card on a 360 dp phone. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='On the stack'>
        <CategoryHeading
          category={SWIGGY.category}
          size={46}
        />
      </StorySection>
      <StorySection title='In the list'>
        <CategoryHeading category={UNKNOWN.category} />
      </StorySection>
      <StorySection title='Long, 280 dp'>
        <View style={{ width: 280 }}>
          <CategoryHeading
            category={LONG.category}
            size={46}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
