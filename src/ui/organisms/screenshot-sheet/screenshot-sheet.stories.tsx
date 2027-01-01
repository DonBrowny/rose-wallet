import {
  COFFEE_SHOT,
  FAILED_SHOT,
  LONG_SHOT,
  PENDING_SHOT,
  PROVISIONS_SHOT,
  RECEIVED_SHOT,
  SMUDGED_SHOT,
} from '@/gallery/sample-screenshots'
import { STORY_OWN_CATEGORIES, STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ScreenshotSheet } from './screenshot-sheet'
import type {
  AddedState,
  AlreadyInRoseState,
  AlreadyRecordedState,
  CheckState,
  NoAmountState,
  NothingToAddState,
  ScreenshotSheetState,
} from './screenshot-sheet-state'

const noop = () => {}

const [FOOD, GROCERIES, , BILLS, SHOPPING] = STORY_PICKER_CATEGORIES
const LONG_CATEGORY = STORY_OWN_CATEGORIES[3]
const LONG_MERCHANT = 'Sri Lakshmi Venkateswara Provision Stores and General Merchants'
const MORNING = new Date(2026, 11, 28, 9, 12)
const EVENING = new Date(2026, 11, 27, 19, 40)
const NOW = new Date(2026, 11, 28, 9, 30)
const USUAL = { name: FOOD.name, look: FOOD.look, reason: 'Your usual for this merchant' }

const ADDED: AddedState = {
  kind: 'added',
  amount: 480,
  merchant: 'Blue Tokai Coffee',
  date: MORNING,
  category: USUAL,
  screenshot: COFFEE_SHOT,
}

/** The user typed their own name over the one on the receipt. */
const CORRECTED: AddedState = {
  ...ADDED,
  amount: 1245,
  merchant: 'Balaji Stores',
  date: EVENING,
  category: { name: GROCERIES.name, look: GROCERIES.look },
  nameOffer: { merchant: 'Balaji Stores', readName: 'Shree Balaji Provision Stores', status: 'open' },
  screenshot: PROVISIONS_SHOT,
}
const LONG_OWN_NAME = 'Lakshmi Stores beside the Old Bus Stand, Fourth Cross Road'

const CHECK: CheckState = {
  kind: 'check',
  amount: '1245',
  merchant: 'Shree Balaji Provision Stores',
  isNewMerchant: true,
  date: EVENING,
  categories: [GROCERIES, FOOD, SHOPPING, BILLS],
  categoryId: null,
  screenshot: PROVISIONS_SHOT,
}

const IN_ROSE: AlreadyInRoseState = {
  kind: 'already-in-rose',
  expense: { merchant: 'Blue Tokai Coffee', amount: 480, date: MORNING, look: FOOD.look, source: 'sms' },
  now: NOW,
  screenshot: COFFEE_SHOT,
}

const RECORDED: AlreadyRecordedState = {
  kind: 'already-recorded',
  spend: { merchant: 'Blue Tokai Coffee', amount: 480, date: MORNING, category: FOOD },
  isCategoryPicked: false,
  recorded: {
    id: 71,
    merchant: 'Coffee with Anjali',
    category: FOOD.name,
    amount: 480,
    date: new Date(2026, 11, 28),
    source: 'manual',
    isDeleted: false,
  },
}

const NO_AMOUNT: NoAmountState = {
  kind: 'no-amount',
  amount: '',
  merchant: 'Blue Tokai Coffee',
  date: MORNING,
  category: USUAL,
  screenshot: SMUDGED_SHOT,
}

const FAILED = {
  kind: 'nothing-to-add',
  reason: 'failed',
  screenshot: FAILED_SHOT,
} satisfies NothingToAddState

const meta = {
  title: 'Organisms/ScreenshotSheet',
  component: ScreenshotSheet,
  args: {
    visible: true,
    state: ADDED,
    onClose: noop,
    onCancel: noop,
    onUndo: noop,
    onDone: noop,
    onAdd: noop,
    onEditAmount: noop,
    onChangeAmount: noop,
    onChangeMerchant: noop,
    onSelectCategory: noop,
    onOpenCategories: noop,
    onSameExpense: noop,
    onAddAsNew: noop,
    onAddAnyway: noop,
    onRememberName: noop,
    testOnly_noKeyboard: true,
  },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof ScreenshotSheet>

export default meta

type Story = StoryObj<typeof meta>

/** How long the story's Rose reads: long enough for a flow to cancel it. */
const READING_TIME = 3000

const SHARED: Record<string, ScreenshotSheetState> = {
  'One Rose is sure of': ADDED,
  'One to check': CHECK,
  'One in Rose already': IN_ROSE,
  'One that may be in Rose': RECORDED,
  'One with no amount': NO_AMOUNT,
  'A failed one': FAILED,
}

/** Share a payment, wait for what Rose makes of it, and answer. The line under the buttons says what the answer was. */
export const Playground: Story = {
  render: function PlaygroundStory() {
    const [visible, setVisible] = useState(false)
    const [state, setState] = useState<ScreenshotSheetState>({ kind: 'reading' })
    const [next, setNext] = useState<ScreenshotSheetState | null>(null)
    const [last, setLast] = useState('Nothing shared yet')

    useEffect(() => {
      if (!next) return
      const timer = setTimeout(() => {
        setState(next)
        setNext(null)
      }, READING_TIME)
      return () => clearTimeout(timer)
    }, [next])

    function share(result: ScreenshotSheetState) {
      setState({ kind: 'reading' })
      setNext(result)
      setVisible(true)
    }

    const close = (how: string) => () => {
      setNext(null)
      setVisible(false)
      setLast(how)
    }

    /** Changes what the user can change in the state there is. */
    const change = (values: Partial<CheckState>) =>
      setState((current) => ({ ...current, ...values }) as ScreenshotSheetState)

    return (
      <BehindSheets>
        <View style={storyStyles.demo}>
          <Text testID='screenshot-story-last'>{last}</Text>
          {Object.entries(SHARED).map(([label, result]) => (
            <Button
              key={label}
              kind='secondary'
              label={label}
              onPress={() => share(result)}
            />
          ))}
        </View>
        <ScreenshotSheet
          visible={visible}
          state={state}
          onClose={close('Closed')}
          onCancel={close('Cancelled')}
          onUndo={close('Undone')}
          onDone={close('Done')}
          onAdd={() => setState(ADDED)}
          onEditAmount={() => change({ isEditingAmount: true })}
          onChangeAmount={(amount) => change({ amount })}
          onChangeMerchant={(merchant) => change({ merchant })}
          onSelectCategory={(categoryId) => change({ categoryId })}
          onOpenCategories={() => setLast('All categories')}
          onSameExpense={() => setState(IN_ROSE)}
          onAddAsNew={() => setState(CHECK)}
          onAddAnyway={() => setState(CHECK)}
          onRememberName={noop}
        />
      </BehindSheets>
    )
  },
}

/** 75. */
export const Reading: Story = { args: { state: { kind: 'reading' } } }

/** 76. */
export const Added: Story = {}

/** A merchant of two lines, an amount in lakhs with paise, and a category with a long name. */
export const AddedLong: Story = {
  args: {
    state: {
      ...ADDED,
      amount: 111111.5,
      merchant: LONG_MERCHANT,
      date: EVENING,
      category: { ...USUAL, name: LONG_CATEGORY.name, look: LONG_CATEGORY.look },
      screenshot: LONG_SHOT,
    },
  },
}

/** The user corrected the merchant's name: Rose offers to use it for the receipt's name from now on (#248). */
export const AddedNameOffer: Story = { args: { state: CORRECTED } }

/** Two long names. */
export const AddedNameOfferLong: Story = {
  args: {
    state: {
      ...CORRECTED,
      amount: 111111.5,
      merchant: LONG_OWN_NAME,
      nameOffer: { merchant: LONG_OWN_NAME, readName: LONG_MERCHANT, status: 'open' },
      screenshot: LONG_SHOT,
    },
  },
}

/** After Yes. */
export const AddedNameRemembered: Story = {
  args: { state: { ...CORRECTED, nameOffer: { ...CORRECTED.nameOffer!, status: 'remembered' } } },
}

/** After Yes, when the name had become another merchant's meanwhile. */
export const AddedNameNotRemembered: Story = {
  args: { state: { ...CORRECTED, nameOffer: { ...CORRECTED.nameOffer!, status: 'changed' } } },
}

/** 77: Add works with no category picked. */
export const Check: Story = { args: { state: CHECK } }

/** The same long values, for a merchant Rose knows, with the long category picked. */
export const CheckLong: Story = {
  args: {
    state: {
      ...CHECK,
      amount: '111111.5',
      merchant: LONG_MERCHANT,
      isNewMerchant: false,
      categories: [LONG_CATEGORY, GROCERIES, FOOD, SHOPPING].map((category, index) => ({ ...category, id: index + 1 })),
      categoryId: 1,
      screenshot: LONG_SHOT,
    },
  },
}

/** The date could not be read: the sheet says which one the expense gets. */
export const CheckNoDate: Story = {
  args: {
    state: {
      ...CHECK,
      date: null,
      screenshot: { ...PROVISIONS_SHOT, reading: { ...PROVISIONS_SHOT.reading, date: null } },
    },
  },
}

/** A save is under way: Add is off, so that nothing is added twice. Cancel is not. */
export const Saving: Story = { args: { state: CHECK, isSaving: true } }

/** The phone had no room for it, say. */
export const CouldNotSave: Story = { args: { state: CHECK, problem: 'Couldn’t save it. Try again.' } }

/** After a tap on the pencil. */
export const CheckEditingAmount: Story = { args: { state: { ...CHECK, isEditingAmount: true } } }

/** 78: a bank's SMS brought it. */
export const AlreadyInRose: Story = { args: { state: IN_ROSE } }

/** A statement brought it, with long values. */
export const AlreadyInRoseFromStatement: Story = {
  args: {
    state: {
      ...IN_ROSE,
      expense: { merchant: LONG_MERCHANT, amount: 111111.5, date: EVENING, look: GROCERIES.look, source: 'statement' },
      screenshot: LONG_SHOT,
    },
  },
}

/** The user typed it in. */
export const AlreadyInRoseTyped: Story = {
  args: {
    state: {
      ...IN_ROSE,
      expense: { merchant: 'Coffee with Anjali', amount: 480, date: MORNING, look: FOOD.look, source: 'manual' },
    },
  },
}

/** A screenshot brought it that is not with it any more. */
export const AlreadyInRoseFromScreenshot: Story = {
  args: { state: { ...IN_ROSE, expense: { ...IN_ROSE.expense, source: 'screenshot' } } },
}

/** The same screenshot again: nothing changed, so there is no Undo. */
export const AlreadyInRoseUnchanged: Story = {
  args: { state: { ...IN_ROSE, expense: { ...IN_ROSE.expense, source: 'screenshot', hadScreenshot: true } } },
}

/** 79: an expense the user typed in. */
export const AlreadyRecorded: Story = { args: { state: RECORDED } }

/** One the user deleted: it can stay deleted, as in the SMS review. */
export const AlreadyRecordedDeleted: Story = {
  args: { state: { ...RECORDED, recorded: { ...RECORDED.recorded, isDeleted: true } } },
}

/** The date of the new one could not be read. */
export const AlreadyRecordedNoDate: Story = {
  args: { state: { ...RECORDED, spend: { ...RECORDED.spend, date: null } } },
}

/** Long names and amounts on both sides. */
export const AlreadyRecordedLong: Story = {
  args: {
    state: {
      ...RECORDED,
      spend: { ...RECORDED.spend, merchant: LONG_MERCHANT, amount: 111111.5, date: EVENING },
      recorded: {
        ...RECORDED.recorded,
        merchant: 'SRI LAKSHMI VENKATESWARA PROVISION STORES INDIRANAGAR',
        category: LONG_CATEGORY.name,
        amount: 111111.5,
        date: EVENING,
        source: 'statement',
      },
    },
  },
}

/** 80: Add is off until an amount is typed. */
export const NoAmount: Story = { args: { state: NO_AMOUNT } }

/** An amount is typed. The merchant could not be read either, and Rose has no category for it. */
export const NoAmountNoMerchant: Story = {
  args: {
    state: {
      ...NO_AMOUNT,
      amount: '480',
      merchant: null,
      category: null,
      screenshot: { ...SMUDGED_SHOT, marks: {}, reading: { date: MORNING } },
    },
  },
}

/** 81: the payment failed. */
export const Failed: Story = { args: { state: FAILED } }

/** It is still pending. */
export const Pending: Story = { args: { state: { ...FAILED, reason: 'pending', screenshot: PENDING_SHOT } } }

/** It is money the user got. */
export const Received: Story = { args: { state: { ...FAILED, reason: 'received', screenshot: RECEIVED_SHOT } } }

/** Any other image. */
export const NoPayment: Story = { args: { state: { kind: 'nothing-to-add', reason: 'no-payment' } } }

/** A file that ends too early, say. */
export const Unreadable: Story = { args: { state: { kind: 'nothing-to-add', reason: 'unreadable' } } }

const storyStyles = StyleSheet.create((theme) => ({
  demo: {
    gap: theme.spacing.xs,
    alignItems: 'flex-start',
  },
}))

/** The second of four screenshots shared at once (#285): the label above the title says which. */
export const SecondOfFour: Story = { args: { place: { position: 2, count: 4, shared: 4 } } }

/** The first of fourteen: Rose reads ten, and this sheet says so. */
export const FirstOfMany: Story = { args: { state: CHECK, place: { position: 1, count: 10, shared: 14 } } }
