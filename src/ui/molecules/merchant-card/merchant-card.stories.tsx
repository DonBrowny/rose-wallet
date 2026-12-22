import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MerchantCard, type MerchantCardCategory } from './merchant-card'

export const QUICK_CATEGORIES: MerchantCardCategory[] = [
  { name: 'Food & dining', look: tokenLook(CATEGORIES.food) },
  { name: 'Transport', look: tokenLook(CATEGORIES.travel) },
  { name: 'Groceries', look: tokenLook(CATEGORIES.grocery) },
  { name: 'Bills', look: tokenLook(CATEGORIES.bills) },
]

const done = async () => {}

function Interactive() {
  const [name, setName] = useState('SUNRISE DAIRY PVT')
  const [category, setCategory] = useState<string | null>(null)
  const [merged, setMerged] = useState<string | null>(null)
  return (
    <MerchantCard
      name={name}
      transactionCount={2}
      total={1120}
      categoryName={category}
      categories={QUICK_CATEGORIES}
      suggestion='Sunrise Dairy'
      mergedInto={merged}
      onRename={async (next) => setName(next)}
      onCategorize={async (next) => setCategory(next)}
      onMerge={async () => setMerged('Sunrise Dairy')}
    />
  )
}

const meta = {
  title: 'Molecules/MerchantCard',
  component: MerchantCard,
  args: {
    name: 'Sample Stationers',
    transactionCount: 1,
    total: 340,
    categoryName: null,
    categories: QUICK_CATEGORIES,
    suggestion: null,
    mergedInto: null,
    onRename: done,
    onCategorize: done,
    onMerge: done,
  },
} satisfies Meta<typeof MerchantCard>

export default meta

type Story = StoryObj<typeof meta>

/** Rename, pick a category or merge. New merchants (37). */
export const Playground: Story = { render: () => <Interactive /> }

/** Every change fails, as when the database can't be written: tap a category to see the error under the card. */
export const Failing: Story = {
  args: {
    onRename: () => Promise.reject(new Error('Could not save')),
    onCategorize: () => Promise.reject(new Error('Could not save')),
    onMerge: () => Promise.reject(new Error('Could not save')),
  },
}

/** Renaming, a category chosen, a merge suggestion, merged, a category off the quick list, and long names. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Renaming, Groceries chosen'>
        <MerchantCard
          name='Sunrise Milk Parlour'
          transactionCount={1}
          total={560}
          categoryName='Groceries'
          categories={QUICK_CATEGORIES}
          suggestion={null}
          mergedInto={null}
          startRenaming
          onRename={done}
          onCategorize={done}
          onMerge={done}
        />
      </StorySection>
      <StorySection title='Merge suggestion'>
        <MerchantCard
          name='SUNRISE DAIRY PVT'
          transactionCount={2}
          total={1120}
          categoryName={null}
          categories={QUICK_CATEGORIES}
          suggestion='Sunrise Dairy'
          mergedInto={null}
          onRename={done}
          onCategorize={done}
          onMerge={done}
        />
      </StorySection>
      <StorySection title='Merged, with a category off the quick list'>
        <MerchantCard
          name='SUNRISE DAIRY PVT'
          transactionCount={2}
          total={1120}
          categoryName='Stationery'
          categories={QUICK_CATEGORIES}
          suggestion='Sunrise Dairy'
          mergedInto='Sunrise Dairy'
          onRename={done}
          onCategorize={done}
          onMerge={done}
        />
      </StorySection>
      <StorySection title='Long name and a large total at 360 dp wide'>
        <View style={storyStyles.narrow}>
          <MerchantCard
            name='UPI PAYMENT TO SUNRISE DAIRY AND MILK PRODUCTS PRIVATE LIMITED'
            transactionCount={128}
            total={1234567.5}
            categoryName={null}
            categories={QUICK_CATEGORIES}
            suggestion='Sunrise Dairy and Milk Products'
            mergedInto={null}
            onRename={done}
            onCategorize={done}
            onMerge={done}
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
