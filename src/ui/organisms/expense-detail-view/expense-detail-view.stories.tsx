import { FIVE_RECEIPTS, THREE_RECEIPTS } from '@/gallery/sample-receipts'
import { COFFEE_SHOT, LONG_SHOT } from '@/gallery/sample-screenshots'
import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import type { ExpenseDetail } from '@/types/expense'
import { Toast } from '@/ui/molecules/toast/toast'
import { styles as toastStyles } from '@/ui/molecules/toast/toast.styles'
import { ConfirmCard } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { receiptProblemToast } from '@/utils/receipt/receipt-words'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { deleteQuestion, ExpenseDetailView } from './expense-detail-view'

const noop = () => {}

// 58-Expense-detail-sms.
const FROM_SMS: ExpenseDetail = {
  id: 1,
  amount: 560,
  merchantId: 3,
  merchantName: 'SUNRISE DAIRY',
  categoryId: 11,
  categoryName: 'Other',
  categoryIcon: null,
  // Other has a slot like any category, and draws its neutral tile.
  categoryColorSlot: 8,
  occurredAt: new Date(2026, 11, 14, 9, 21),
  source: 'sms',
  smsSender: 'AD-ICICIT-S',
  smsBody: 'Rs.560.00 spent on ICICI Bank Card XX9876 at SUNRISE DAIRY. Avl Limit Rs 50,000.00',
  bank: 'ICICI',
  account: '9876',
  monthTotal: 62222,
}

// 10-Expense-detail, as a statement row.
const FROM_STATEMENT: ExpenseDetail = {
  ...FROM_SMS,
  amount: 480,
  merchantName: 'Blue Tokai Coffee',
  categoryName: 'Food & dining',
  categoryIcon: 'utensils',
  categoryColorSlot: 0,
  occurredAt: new Date(2026, 7, 18),
  source: 'statement',
  smsSender: undefined,
  smsBody: undefined,
  narration: 'UPI/DR/418211/BLUE TOKAI/HDFC/bluetokai@okhdfc',
  bank: 'HDFC',
  account: '4412',
  monthTotal: 40000,
}

const TYPED: ExpenseDetail = {
  ...FROM_SMS,
  amount: 120,
  merchantName: 'Chai with Anjali',
  categoryName: 'Food & dining',
  categoryIcon: 'utensils',
  categoryColorSlot: 0,
  occurredAt: new Date(2026, 7, 17, 17, 5),
  source: 'manual',
  smsSender: undefined,
  smsBody: undefined,
  bank: null,
  account: null,
  monthTotal: 40000,
}

const meta = {
  title: 'Organisms/ExpenseDetailView',
  component: ExpenseDetailView,
  args: {
    expense: FROM_SMS,
    onBack: noop,
    onDelete: noop,
    onCancelDelete: noop,
    onConfirmDelete: noop,
    onRecategorise: noop,
    recategorise: {
      visible: false,
      categories: STORY_PICKER_CATEGORIES,
      pastExpenseCount: 6,
      onClose: noop,
      onMove: noop,
    },
    onEdit: noop,
  },
  parameters: { controls: { include: ['confirmingDelete'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story, { parameters }: { parameters: { frameHeight?: number; lift?: number } }) => {
      const height = parameters.frameHeight ?? 700
      return (
        <View
          testID='expense-detail-frame'
          style={{ height, overflow: parameters.lift ? 'hidden' : undefined }}
        >
          {parameters.lift ? (
            <View style={{ height: height + parameters.lift, marginTop: -parameters.lift }}>
              <Story />
            </View>
          ) : (
            <Story />
          )}
        </View>
      )
    },
  ],
} satisfies Meta<typeof ExpenseDetailView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Read from an SMS (58). */
export const FromSms: Story = {}

/** Read from a bank statement: the statement line, and no time. */
export const FromStatement: Story = { args: { expense: FROM_STATEMENT } }

/** Typed in (#109): no message, no account. */
export const Typed: Story = { args: { expense: TYPED } }

/** Typed in without saying what it was: its category is the title. */
export const TypedWithoutName: Story = { args: { expense: { ...TYPED, merchantId: null, merchantName: 'Unknown' } } }

// 82-Expense-detail-screenshot.
const FROM_SCREENSHOT: ExpenseDetail = {
  ...TYPED,
  amount: 480,
  merchantName: 'Blue Tokai Coffee',
  occurredAt: new Date(2026, 11, 28, 9, 12),
  source: 'screenshot',
  bank: 'HDFC',
  account: '4412',
  upiReference: '636248107352',
  monthTotal: 62222,
}

/** Read from a payment screenshot (82): the part Rose read, which opens the whole image. */
export const FromScreenshot: Story = {
  args: { expense: FROM_SCREENSHOT, screenshot: COFFEE_SHOT, onOpenScreenshot: noop },
  // Its card reaches lower than a message.
  parameters: { frameHeight: 780 },
}

/** An SMS brought it, and a screenshot joined it: the message first, then the screenshot. Long values. */
export const SmsWithScreenshot: Story = {
  args: {
    expense: {
      ...FROM_SMS,
      amount: 111111.5,
      merchantName: 'Sri Lakshmi Venkateswara Provision Stores and General Merchants',
      occurredAt: new Date(2026, 11, 27, 19, 40),
      upiReference: '636119820467',
      monthTotal: 250001,
      smsBody: 'Rs.1,11,111.50 debited from A/c XX9876 to SRI LAKSHMI VENKATESWARA PROVISION. UPI Ref 636119820467.',
    },
    screenshot: LONG_SHOT,
    onOpenScreenshot: noop,
  },
}

// 86-Expense-detail-no-receipt.
const WITH_BILL: ExpenseDetail = {
  ...FROM_SMS,
  amount: 5539,
  merchantName: 'Kaveri Electronics',
  categoryName: 'Shopping',
  categoryIcon: 'shopping-bag',
  categoryColorSlot: 4,
  occurredAt: new Date(2026, 11, 12, 18, 42),
  smsSender: 'AD-HDFCBK-S',
  smsBody:
    'Rs.5539.00 debited from HDFC Bank A/c XX4412 on 12-12-26 to KAVERI ELECTRONICS. UPI Ref 634812907755. Avl bal Rs.38,420.15',
  bank: 'HDFC',
  account: '4412',
  upiReference: '634812907755',
  monthTotal: 62222,
}

const RECEIPTS = { receipts: THREE_RECEIPTS, onAdd: noop, onOpen: noop }

/** The view is higher than the frame, which shows its end: the receipts and the buttons. */
const END = { frameHeight: 735, lift: 230, hideFullScreenButton: true }

/** No receipt yet (86): the place to add one, under the message. */
export const AddReceipt: Story = {
  args: { expense: WITH_BILL, receipts: { ...RECEIPTS, receipts: [] } },
  parameters: { ...END, lift: 114 },
}

/** On a typed expense it comes after the facts. */
export const AddReceiptTyped: Story = {
  args: { expense: { ...TYPED, merchantName: 'Mixer grinder' }, receipts: { ...RECEIPTS, receipts: [] } },
}

/** Three receipts (88). */
export const WithReceipts: Story = { args: { expense: WITH_BILL, receipts: RECEIPTS }, parameters: END }

/** Two more are being kept (89). */
export const KeepingReceipts: Story = {
  args: { expense: WITH_BILL, receipts: { ...RECEIPTS, receipts: THREE_RECEIPTS.slice(0, 1), adding: 2 } },
  parameters: END,
}

/** Five (90). */
export const FiveReceipts: Story = {
  args: { expense: WITH_BILL, receipts: { ...RECEIPTS, receipts: FIVE_RECEIPTS } },
  parameters: END,
}

/** A file that is too large (91): a toast says so, and the others are kept. */
export const ReceiptTooLarge: Story = {
  args: { expense: WITH_BILL, receipts: RECEIPTS },
  parameters: { ...END, lift: 300 },
  render: (args, { parameters }) => (
    <>
      <ExpenseDetailView {...args} />
      <Toast
        {...receiptProblemToast({ kind: 'too-large', count: 1 })}
        // Where ToastHost puts it, on a screen with no footer.
        style={toastStyles.host(0, parameters.frameHeight)}
      />
    </>
  ),
}

/** The receipts under a merchant of two lines and an amount in lakhs with paise, on a phone 360 dp wide. */
export const ReceiptsLong: Story = {
  args: {
    expense: {
      ...WITH_BILL,
      amount: 111111.5,
      merchantName: 'Sri Lakshmi Venkateswara Provision Stores and General Merchants',
      monthTotal: 250001,
      smsBody: undefined,
    },
    receipts: { ...RECEIPTS, receipts: FIVE_RECEIPTS },
  },
  parameters: END,
  decorators: [
    (Story) => (
      <View style={storyStyles.narrow}>
        <Story />
      </View>
    ),
  ],
}

/** The same as the phone shows it, from its top: scroll to the receipts. */
export const ReceiptsLongPhone: Story = {
  args: ReceiptsLong.args,
  parameters: { frameHeight: 620, hideFullScreenButton: true },
  decorators: ReceiptsLong.decorators,
}

/** The bin asks first, and says that the receipts go too (101): the question without its layer, at 360 dp. */
export const DeleteQuestion: Story = {
  args: { expense: WITH_BILL, receipts: RECEIPTS },
  render: ({ expense, receipts }) => (
    <View
      testID='expense-delete-question'
      style={storyStyles.question}
    >
      <ConfirmCard
        title='Delete expense?'
        message={deleteQuestion(expense, receipts?.receipts.length)}
        confirmLabel='Delete'
        destructive
        onClose={noop}
        onConfirm={noop}
      />
    </View>
  ),
}

/** The bank is known but not the account. */
export const BankOnly: Story = { args: { expense: { ...FROM_SMS, account: null } } }

/** A long merchant, a large amount with paise, an SMS whose text could not be read. */
export const LongContent: Story = {
  args: {
    expense: {
      ...FROM_SMS,
      amount: 125000.5,
      merchantName: 'Sri Lakshmi Venkateswara Provision Stores and General Merchants',
      monthTotal: 250001,
      smsBody: undefined,
      bank: null,
      account: '9876',
    },
  },
}

/** The bin asks first (61). */
export const DeleteDialog: Story = { args: { confirmingDelete: true } }

/** Recategorise (60): the sheet over an SMS expense in Other, with Groceries chosen. */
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

const storyStyles = StyleSheet.create((theme) => ({
  narrow: {
    flex: 1,
    width: 360,
  },
  // 24 from the sides, as ModalLayer.
  question: {
    width: 360,
    padding: theme.spacing.xl,
  },
}))
