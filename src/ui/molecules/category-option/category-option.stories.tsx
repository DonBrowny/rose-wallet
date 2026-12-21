import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { OTHER_LOOK, tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryOption } from './category-option'

const meta = {
  title: 'Molecules/CategoryOption',
  component: CategoryOption,
  args: {
    name: CATEGORIES.grocery.label,
    look: tokenLook(CATEGORIES.grocery),
    selected: false,
    showPressed: false,
  },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof CategoryOption>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. A tap chooses the option, a second one clears it. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selected, setSelected] = useState(args.selected)

    return (
      <CategoryOption
        {...args}
        selected={selected}
        onPress={() => setSelected((value) => !value)}
        style={storyStyles.option}
      />
    )
  },
}

/** Resting, chosen and pressed, side by side; a long name and Other. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='resting · chosen · pressed'>
        <StoryRow>
          <CategoryOption
            name={CATEGORIES.food.label}
            look={tokenLook(CATEGORIES.food)}
            style={storyStyles.option}
          />
          <CategoryOption
            testID='category-option-chosen'
            name={CATEGORIES.grocery.label}
            look={tokenLook(CATEGORIES.grocery)}
            selected
            style={storyStyles.option}
          />
          <CategoryOption
            name={CATEGORIES.travel.label}
            look={tokenLook(CATEGORIES.travel)}
            showPressed
            style={storyStyles.option}
          />
        </StoryRow>
      </StorySection>
      <StorySection title='long name · other'>
        <StoryRow>
          <CategoryOption
            name={CATEGORIES.fun.label}
            look={tokenLook(CATEGORIES.fun)}
            style={storyStyles.option}
          />
          <CategoryOption
            name='Other'
            look={OTHER_LOOK}
            style={storyStyles.option}
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** Several can be chosen (57): chosen, and dimmed while no more can be. */
export const Multiple: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='chosen · dimmed · dimmed long name'>
        <StoryRow>
          <CategoryOption
            testID='category-option-multiple-chosen'
            name={CATEGORIES.food.label}
            look={tokenLook(CATEGORIES.food)}
            multiple
            selected
            style={storyStyles.option}
          />
          <CategoryOption
            testID='category-option-dimmed'
            name={CATEGORIES.shop.label}
            look={tokenLook(CATEGORIES.shop)}
            multiple
            dimmed
            style={storyStyles.option}
          />
          <CategoryOption
            name={CATEGORIES.fun.label}
            look={tokenLook(CATEGORIES.fun)}
            multiple
            dimmed
            style={storyStyles.option}
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

// The width of one of four columns in the sheet on a 412 dp phone.
const storyStyles = StyleSheet.create({
  option: {
    width: 87,
  },
})
