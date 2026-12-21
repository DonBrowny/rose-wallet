import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { CATEGORIES } from '@/theme/expense-tokens'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import { OTHER_LOOK, tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { RecategoriseSheet, type PickerCategory } from './recategorise-sheet'

const noop = () => {}

const PICKER_CATEGORIES = STORY_PICKER_CATEGORIES

const OTHER: PickerCategory = { id: 11, name: 'Other', look: OTHER_LOOK }

const meta = {
  title: 'Organisms/RecategoriseSheet',
  component: RecategoriseSheet,
  args: {
    visible: true,
    merchantName: 'SUNRISE DAIRY',
    categories: PICKER_CATEGORIES,
    currentCategoryId: 2,
    pastExpenseCount: 6,
    onClose: noop,
    onMove: noop,
  },
  argTypes: { visible: { control: false }, categories: { control: false } },
} satisfies Meta<typeof RecategoriseSheet>

export default meta

type Story = StoryObj<typeof meta>

/** Open it, choose a category and Move: the line above the button says what moved. */
export const Playground: Story = {
  args: { visible: false },
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(args.visible)
    const [current, setCurrent] = useState(args.currentCategoryId)
    const [moved, setMoved] = useState('')

    return (
      <BehindSheets>
        <Text>{moved || 'Nothing moved yet'}</Text>
        <Button
          label='Recategorise'
          onPress={() => setVisible(true)}
        />
        <RecategoriseSheet
          {...args}
          visible={visible}
          currentCategoryId={current}
          onClose={() => setVisible(false)}
          onMove={(id, all) => {
            setCurrent(id)
            setMoved(`Moved to ${id}${all ? ', with the merchant' : ''}`)
          }}
        />
      </BehindSheets>
    )
  },
}

/** 60-Expense-recategorise as drawn: Groceries chosen, six past expenses. */
export const Open: Story = {}

/** The merchant has no other expense yet: the switch speaks of new ones only. */
export const FirstFromMerchant: Story = { args: { pastExpenseCount: 0 } }

/** An expense with no merchant: no switch. */
export const NoMerchant: Story = { args: { merchantName: 'Unknown', pastExpenseCount: null } }

/** The expense is in Other, which is in the grid too, and the user has more categories than fit in three rows. */
export const ManyCategories: Story = {
  args: {
    currentCategoryId: OTHER.id,
    categories: [
      ...PICKER_CATEGORIES,
      OTHER,
      { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 3 } },
      { id: 13, name: 'Personal care', look: tokenLook(CATEGORIES.shop) },
    ],
  },
}

/** An expense with no category: nothing is chosen and Move waits for a choice. */
export const Uncategorized: Story = { args: { currentCategoryId: null } }
