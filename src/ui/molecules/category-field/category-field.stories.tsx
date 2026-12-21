import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { OTHER_LOOK, tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { CategoryField } from './category-field'

const noop = () => {}

const meta = {
  title: 'Molecules/CategoryField',
  component: CategoryField,
  args: {
    label: 'Category',
    value: 'Other',
    look: OTHER_LOOK,
    onPress: noop,
    showPressed: false,
  },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof CategoryField>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. A tap counts. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [taps, setTaps] = useState(0)

    return (
      <CategoryField
        {...args}
        value={taps ? `${args.value} · ${taps}` : args.value}
        onPress={() => setTaps((count) => count + 1)}
      />
    )
  },
}

/** Other (as on 59), a coloured category, no category, pressed, and a long name. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='other'>
        <CategoryField
          label='Category'
          value='Other'
          look={OTHER_LOOK}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='groceries'>
        <CategoryField
          label='Category'
          value={CATEGORIES.grocery.label}
          look={tokenLook(CATEGORIES.grocery)}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='uncategorized'>
        <CategoryField
          label='Category'
          value='Uncategorized'
          look={UNCATEGORIZED_LOOK}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='pressed'>
        <CategoryField
          label='Category'
          value={CATEGORIES.home.label}
          look={tokenLook(CATEGORIES.home)}
          onPress={noop}
          showPressed
        />
      </StorySection>
      <StorySection title='long name'>
        <CategoryField
          label='Category'
          value='Subscriptions and memberships for the whole family'
          look={{ kind: 'letter', letter: 'S', slot: 4 }}
          onPress={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}
