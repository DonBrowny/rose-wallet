import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import type { Expense } from '@/types/expense'
import { OTHER_LOOK } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ExpenseEditView } from './expense-edit-view'

const noop = () => {}

// 59-Expense-edit.
const FROM_SMS: Expense = {
  id: 1,
  amount: 560,
  merchantName: 'SUNRISE DAIRY',
  categoryName: 'Other',
  categoryIcon: null,
  // Other has a slot like any category, and draws its neutral tile.
  categoryColorSlot: 8,
  occurredAt: new Date(2026, 11, 14, 9, 21),
  source: 'sms',
  smsSender: 'AD-ICICIT-S',
  smsBody: 'Rs.560.00 spent on ICICI Bank Card XX9876 at SUNRISE DAIRY. Avl Limit Rs 50,000.00',
}

const FROM_STATEMENT: Expense = {
  ...FROM_SMS,
  merchantName: 'Blue Tokai Coffee',
  source: 'statement',
  occurredAt: new Date(2026, 7, 18),
  smsSender: undefined,
  smsBody: undefined,
  narration: 'UPI/DR/418211/BLUE TOKAI/HDFC/bluetokai@okhdfc',
  statementName: 'HDFC savings',
}

const TYPED: Expense = { ...FROM_SMS, merchantName: 'Chai with Anjali', source: 'manual', smsBody: undefined }

const meta = {
  title: 'Organisms/ExpenseEditView',
  component: ExpenseEditView,
  args: {
    expense: FROM_SMS,
    merchant: 'SUNRISE DAIRY',
    category: { id: 11, name: 'Other', look: OTHER_LOOK },
    amount: '560',
    onChangeMerchant: noop,
    onPressCategory: noop,
    recategorise: {
      visible: false,
      categories: STORY_PICKER_CATEGORIES,
      pastExpenseCount: 6,
      onClose: noop,
      onMove: noop,
    },
    onChangeAmount: noop,
    onBack: noop,
    onSave: noop,
  },
  parameters: { controls: { include: ['merchant', 'amount', 'saveDisabled'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='expense-edit-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ExpenseEditView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Read from an SMS (59). */
export const FromSms: Story = {}

/** Read from a bank statement: the statement line under the template's name, dated without a time. */
export const FromStatement: Story = { args: { expense: FROM_STATEMENT, merchant: 'Blue Tokai Coffee' } }

/** Typed in (#109): what it was in place of the merchant, and no message. */
export const Typed: Story = { args: { expense: TYPED, merchant: TYPED.merchantName } }

/** Typed in without saying what it was: the field is empty. */
export const TypedWithoutName: Story = {
  args: { expense: { ...TYPED, merchantName: 'Unknown' }, merchant: '' },
}

/** The amount was cleared: Save is off. */
export const NoAmount: Story = { args: { amount: '', saveDisabled: true } }

/** The Category field opened the Recategorise sheet (60) over Edit. */
export const Recategorise: Story = {
  args: {
    recategorise: {
      visible: true,
      categories: STORY_PICKER_CATEGORIES,
      pastExpenseCount: 6,
      onClose: noop,
      onMove: noop,
    },
  },
}
