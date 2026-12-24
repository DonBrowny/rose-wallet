import { CATEGORIES } from '@/theme/expense-tokens'
import { OTHER_LOOK, tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryCard } from './category-card'

const meta = {
  title: 'Molecules/CategoryCard',
  component: CategoryCard,
  args: { name: 'Food & dining', look: tokenLook(CATEGORIES.food), amount: 4400, share: 0.11 },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof CategoryCard>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** The four cards of 04-Home. */
export const Strip: Story = {
  render: () => (
    <View style={storyStyles.row}>
      <CategoryCard
        name='Food & dining'
        look={tokenLook(CATEGORIES.food)}
        amount={4400}
        share={0.11}
      />
      <CategoryCard
        name='Transport'
        look={tokenLook(CATEGORIES.travel)}
        amount={5165}
        share={0.13}
      />
      <CategoryCard
        name='Groceries'
        look={tokenLook(CATEGORIES.grocery)}
        amount={6340}
        share={0.17}
      />
      <CategoryCard
        name='Bills'
        look={tokenLook(CATEGORIES.bills)}
        amount={5499}
        share={0.14}
      />
    </View>
  ),
}

/** A category with no icon, Other, and one with nothing spent. */
export const Looks: Story = {
  render: () => (
    <View style={storyStyles.row}>
      <CategoryCard
        name='Pets'
        look={{ kind: 'letter', letter: 'P', slot: 5 }}
        amount={900}
        share={0.4}
      />
      <CategoryCard
        name='Other'
        look={OTHER_LOOK}
        amount={1350}
        share={0.6}
      />
      <CategoryCard
        name='Bills'
        look={tokenLook(CATEGORIES.bills)}
        amount={0}
        share={0}
      />
    </View>
  ),
}

/**
 * Amounts too long for their card: short, rounded down. ₹99,99,999 is not yet a crore. The lower row is as wide as on a
 * 360 dp screen: ₹38,420 is too wide there, and gets smaller, because "₹38.42 K" is wider still.
 */
export const LongAmounts: Story = {
  render: () => (
    <View style={storyStyles.rows}>
      {[undefined, 320].map((width) => (
        <View
          key={width ?? 'full'}
          style={[storyStyles.row, { width }]}
        >
          <CategoryCard
            name='Food & dining'
            look={tokenLook(CATEGORIES.food)}
            amount={11111111}
            share={0.27}
          />
          <CategoryCard
            name='Shopping'
            look={tokenLook(CATEGORIES.shop)}
            amount={9999999}
            share={0.24}
          />
          <CategoryCard
            name='Transport'
            look={tokenLook(CATEGORIES.travel)}
            amount={38420}
            share={0.01}
          />
          <CategoryCard
            name='Bills'
            look={tokenLook(CATEGORIES.bills)}
            amount={999999999}
            share={0.48}
          />
        </View>
      ))}
    </View>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  rows: { gap: 20 },
  row: { flexDirection: 'row', gap: 9 },
}))
