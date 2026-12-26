import { STORY_PICKER_CATEGORIES, STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import { OTHER_LOOK } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { newSpendsWording, RecategoriseSheet, type PickerCategory } from './recategorise-sheet'

const noop = () => {}

const PICKER_CATEGORIES = STORY_PICKER_CATEGORIES

const OTHER: PickerCategory = { id: 11, name: 'Other', look: OTHER_LOOK }

const PETS: PickerCategory = { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 2 } }

const PET_CARE_LOOK: PickerCategory['look'] = { kind: 'letter', letter: 'P', slot: 7 }

/** Makes the category at once, as the screen's database would, with the next id. */
async function createCategory(name: string): Promise<PickerCategory> {
  return { id: 99, name, look: { kind: 'letter', letter: name[0].toUpperCase(), slot: 2 } }
}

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
    onCreateCategory: createCategory,
  },
  argTypes: {
    visible: { control: false },
    categories: { control: false },
    onCreateCategory: { control: false },
    startNaming: { control: false },
    startCreated: { control: false },
    startQuery: { control: false },
  },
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

/** For a merchant's new spends, in Settings › Merchants: other words, nothing chosen yet, and no switch. */
export const NewSpends: Story = {
  args: { currentCategoryId: null, pastExpenseCount: null, wording: newSpendsWording('Swiggy') },
}

/** The merchant has no other expense yet: the switch speaks of new ones only, which start there but are asked about. */
export const FirstFromMerchant: Story = { args: { pastExpenseCount: 0 } }

/** The user set the merchant to Always ask: its other expenses move, and Rose still asks about new ones. */
export const AlwaysAsk: Story = {
  args: { merchantName: 'Paytm', pastExpenseCount: 3, merchantSetting: 'always-ask' },
}

/** An expense with no merchant: no switch. */
export const NoMerchant: Story = { args: { merchantName: 'Unknown', pastExpenseCount: null } }

/** The expense is in Other, which is in the grid too, with twelve categories: the most the grid shows. */
export const TwelveCategories: Story = {
  args: {
    currentCategoryId: OTHER.id,
    categories: [...PICKER_CATEGORIES, OTHER, { ...PETS, look: { kind: 'letter', letter: 'P', slot: 3 } }],
  },
}

/** Thirteen categories: the search in place of the grid, the recent ones before typing, Other (chosen) first. */
export const Search: Story = {
  args: { categories: STORY_SEARCH_CATEGORIES, currentCategoryId: OTHER.id, merchantName: 'SUNRISE DAIRY' },
}

/** 71: "Pet care" typed. Create it first, then Pets and Personal care; the button creates and moves. */
export const SearchTyping: Story = { args: { ...Search.args, startQuery: 'Pet care' } }

/** A name a category has, in other capitals: no Create, and the button still moves. */
export const SearchExactName: Story = { args: { ...Search.args, startQuery: 'PETS' } }

/** Nothing close and nothing to create: a line says so. */
export const SearchNothingFound: Story = { args: { ...Search.args, startQuery: 'Uncategorized' } }

/** "Pet care" just made from the search: chosen, first among the recent ones, with its line. */
export const SearchCreated: Story = {
  args: {
    ...Search.args,
    categories: [...STORY_SEARCH_CATEGORIES, { id: 14, name: 'Pet care', look: PET_CARE_LOOK, expenseCount: 0 }],
    startCreated: { id: 14, name: 'Pet care', look: PET_CARE_LOOK, expenseCount: 0 },
  },
}

/** Making the category failed: the search stays, with the line that says so. */
export const SearchCreateFailed: Story = { args: { ...Search.args, startQuery: 'Pet care', startFailed: true } }

/** A screen with no way to make categories: matches only, and Move. */
export const SearchWithoutCreate: Story = {
  args: { ...Search.args, startQuery: 'Pet care', onCreateCategory: undefined },
}

/** An expense with no category: nothing is chosen and Move waits for a choice. */
export const Uncategorized: Story = { args: { currentCategoryId: null } }

/** 69: a category made before (Pets, by its letter) and "+ New" last in the grid. */
export const WithNew: Story = { args: { categories: [...PICKER_CATEGORIES, PETS] } }

/** 70: naming "Dairy". The grid keeps its first row, the preview shows its letter, the button creates and moves. */
export const Naming: Story = { args: { startNaming: 'Dairy' } }

/** Naming, with nothing typed yet: ✓ and "Create and move" are off. */
export const NamingEmpty: Story = { args: { startNaming: '' } }

/** Naming a name close to one there is (67): it is offered first. */
export const NamingCloseMatch: Story = { args: { startNaming: 'Grocery' } }

/** Naming the longest name a category can have. */
export const NamingLongName: Story = { args: { startNaming: 'Kids school uniforms' } }

/** Pets just made with ✓: chosen, with its line, and Move names it. */
export const Created: Story = { args: { categories: [...PICKER_CATEGORIES, PETS], startCreated: PETS } }

/** The category could not be made: the field stays, with the line that says so. */
export const CreateFailed: Story = { args: { startNaming: 'Dairy', startFailed: true } }

/** A screen with no way to make categories: no "+ New". */
export const WithoutNew: Story = { args: { onCreateCategory: undefined } }
