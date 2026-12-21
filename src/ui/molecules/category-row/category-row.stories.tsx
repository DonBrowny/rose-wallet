import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { categoryLook, OTHER_LOOK, tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryRow } from './category-row'

const meta = {
  title: 'Molecules/CategoryRow',
  component: CategoryRow,
  args: {
    name: 'Groceries',
    look: tokenLook(CATEGORIES.grocery),
    amount: '₹6,340',
    share: '17%',
    count: 6,
    bar: 0.7,
  },
  argTypes: {
    bar: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
    look: { control: false },
  },
} satisfies Meta<typeof CategoryRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The largest category with one expense, a smaller one, a letter, and the two neutral looks. */
export const Looks: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Icon · letter · Other · Uncategorized'>
        <View>
          <CategoryRow
            name='Rent & home'
            look={tokenLook(CATEGORIES.home)}
            amount='₹9,000'
            share='23%'
            count={1}
            bar={1}
          />
          <CategoryRow
            name='Groceries'
            look={tokenLook(CATEGORIES.grocery)}
            amount='₹6,340'
            share='17%'
            count={6}
            bar={0.7}
          />
          <CategoryRow
            name='Pets'
            look={categoryLook({ name: 'Pets', icon: null, colorSlot: 8 })}
            amount='₹3,200'
            share='8%'
            count={3}
            bar={0.36}
          />
          <CategoryRow
            name='Other'
            look={OTHER_LOOK}
            amount='₹2,000'
            share='5%'
            count={2}
            bar={0.22}
          />
          <CategoryRow
            name='Uncategorized'
            look={UNCATEGORIZED_LOOK}
            amount='₹40'
            share='<1%'
            count={1}
            bar={0.01}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** A long name, a large amount and many expenses in 320 dp: a 360 dp phone less the 20 at each side. */
export const LongText: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='At 360 dp wide'>
        <View style={storyStyles.narrow}>
          <CategoryRow
            name='Weekend trips with the whole family and friends from college'
            look={categoryLook({ name: 'Weekend trips', icon: 'plane', colorSlot: 5 })}
            amount='₹1,23,45,678.50'
            share='100%'
            count={1234}
            bar={1}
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
