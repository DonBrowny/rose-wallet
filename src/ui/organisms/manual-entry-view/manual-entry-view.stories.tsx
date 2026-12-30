import { FIVE_RECEIPTS, FRONT, THREE_RECEIPTS, WARRANTY } from '@/gallery/sample-receipts'
import { STORY_ENTRY_CATEGORIES, STORY_OWN_CATEGORIES } from '@/gallery/story-categories'
import { screenFrame } from '@/gallery/story-layout.styles'
import { CATEGORIES } from '@/theme/expense-tokens'
import { Toast } from '@/ui/molecules/toast/toast'
import { useFooterHeight } from '@/ui/molecules/toast/toast-footer'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { styles as toastStyles } from '@/ui/molecules/toast/toast.styles'
import { tokenLook } from '@/utils/category/category-look'
import { typeAmount } from '@/utils/expense/type-amount'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { RECEIPT_TAKEN_OFF, waitingForReceiptsNote } from '@/utils/receipt/receipt-words'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ManualEntryView } from './manual-entry-view'

const noop = () => {}

const FRAME_HEIGHT = 750
/** As high as the app bar. */
const LIFT = 54

const meta = {
  title: 'Organisms/ManualEntryView',
  component: ManualEntryView,
  args: {
    amount: '',
    onAmountKey: noop,
    onPressAmount: noop,
    now: new Date(2026, 11, 21, 9, 30),
    categories: STORY_ENTRY_CATEGORIES,
    categoryId: 1,
    onSelectCategory: noop,
    name: '',
    onChangeName: noop,
    onBack: noop,
    onSave: noop,
  },
  // Storybook's full-screen button would lie over Save.
  parameters: { controls: { include: ['isKeyboardShown', 'isSaving'] }, hideFullScreenButton: true },
  decorators: [
    (Story) => (
      <View
        testID='manual-entry-frame'
        style={storyStyles.frame}
      >
        <View style={storyStyles.withoutInsets}>
          <Story />
        </View>
      </View>
    ),
  ],
} satisfies Meta<typeof ManualEntryView>

export default meta

type Story = StoryObj<typeof meta>

/** Type an amount, pick a category and say what it was. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [amount, setAmount] = useState(args.amount)
    const [categoryId, setCategoryId] = useState(args.categoryId)
    const [name, setName] = useState(args.name)

    return (
      <ManualEntryView
        {...args}
        amount={amount}
        onAmountKey={(key) => setAmount((current) => typeAmount(current, key))}
        categoryId={categoryId}
        onSelectCategory={setCategoryId}
        name={name}
        onChangeName={setName}
      />
    )
  },
}

/** 11-Manual-entry: no amount yet, so Save is off. */
export const Empty: Story = {}

export const Filled: Story = { args: { amount: '480.50', categoryId: 3, name: 'Chai with Anjali' } }

/** The largest amount the keypad takes shrinks to fit. */
export const LargeAmount: Story = { args: { amount: '99999999.99' } }

/** The user's own categories, and the longest name the field takes. */
export const LongNames: Story = {
  args: {
    amount: '1250',
    categories: STORY_OWN_CATEGORIES,
    categoryId: 4,
    name: 'Sri Lakshmi Provision Stores, Jayanagar.',
  },
}

/** A 360 dp wide phone. */
export const Narrow: Story = {
  args: { amount: '99999999.99', name: 'Chai with Anjali' },
  decorators: [
    (Story) => (
      <View style={storyStyles.narrow}>
        <Story />
      </View>
    ),
  ],
}

/** A small phone, 360 by 640 dp: the keypad stays, and the category and the name scroll. */
export const Small: Story = {
  args: { amount: '480', name: 'Chai with Anjali' },
  decorators: [
    (Story) => (
      <View style={storyStyles.small}>
        <Story />
      </View>
    ),
  ],
}

/** The categories are loading, there are none, or they could not be read: the expense can still be saved. */
export const NoCategories: Story = { args: { amount: '480', categories: [], categoryId: null } }

/** The phone's keyboard is up for the name, in place of the keypad. */
export const Naming: Story = {
  args: { amount: '480', name: 'Chai with', isKeyboardShown: true },
  decorators: [
    (Story) => (
      <View style={storyStyles.aboveKeyboard}>
        <Story />
      </View>
    ),
  ],
}

/** The name before the amount: Save stays off, above the keyboard. */
export const NamingNoAmount: Story = { ...Naming, args: { amount: '', isKeyboardShown: true } }

/** The name on a small phone, 360 by 640 dp with the keyboard up: the amount and Save stay, the name scrolls into view. */
export const NamingNarrow: Story = {
  args: { amount: '99999999.99', name: 'Chai with Anjali', isKeyboardShown: true },
  decorators: [
    (Story) => (
      <View style={storyStyles.smallAboveKeyboard}>
        <Story />
      </View>
    ),
  ],
}

/** The save is under way: Save is off. */
export const Saving: Story = { args: { amount: '480', name: 'Chai with Anjali', isSaving: true } }

/** The save failed: everything typed stays, and a toast says so. */
export const SaveFailed: Story = {
  args: { amount: '480', name: 'Chai with Anjali' },
  render: function SaveFailedStory(args) {
    const footerHeight = useFooterHeight()
    return (
      <>
        <ManualEntryView {...args} />
        {/* As in the app, the footer is there before the toast. */}
        {footerHeight > 0 ? (
          <Toast
            tone='warning'
            message='Couldn’t save the expense'
            // Where ToastHost puts it.
            style={toastStyles.host(footerHeight, FRAME_HEIGHT)}
          />
        ) : null}
      </>
    )
  },
}

// 97-New-expense-receipts.
const MIXER = {
  amount: '5539',
  name: 'Mixer grinder',
  now: new Date(2026, 11, 12, 18, 42),
  categories: [CATEGORIES.food, CATEGORIES.travel, CATEGORIES.bills, CATEGORIES.shop, CATEGORIES.health].map(
    (token, index) => ({ id: index + 1, name: token.label, look: tokenLook(token) })
  ),
  categoryId: 4,
}
const RECEIPTS = { receipts: [FRONT.receipt, WARRANTY.receipt], onAdd: noop, onTakeOff: noop }

/** The gallery has less room than a phone: the view is higher than the frame, which leaves its bar out. */
const lifted: Decorator = (Story) => (
  <View style={storyStyles.lifted}>
    <Story />
  </View>
)

/** The place to add a receipt (96). */
export const AddReceipt: Story = {
  args: { ...MIXER, receipts: { ...RECEIPTS, receipts: [] } },
  decorators: [lifted],
}

/** Two receipts (97). */
export const WithReceipts: Story = { args: { ...MIXER, receipts: RECEIPTS }, decorators: [lifted] }

/** Save encrypts the receipts, or takes a while for another reason. */
export const SavingReceipts: Story = {
  args: { ...MIXER, receipts: RECEIPTS, isSaving: true, savingOverlay: {} },
  decorators: [lifted],
}

/** Save waits for the second one, which a cloud app still fetches. */
export const SavingWaits: Story = {
  args: {
    ...MIXER,
    receipts: { ...RECEIPTS, receipts: [FRONT.receipt], adding: 1 },
    isSaving: true,
    savingOverlay: { note: waitingForReceiptsNote(1) },
  },
  decorators: [
    (Story) => (
      <View style={[storyStyles.lifted, storyStyles.phone360]}>
        <Story />
      </View>
    ),
  ],
}

/** Five, on a phone 360 dp wide. */
export const FiveReceiptsNarrow: Story = {
  args: { ...MIXER, receipts: { ...RECEIPTS, receipts: FIVE_RECEIPTS } },
  decorators: [
    (Story) => (
      <View style={[storyStyles.lifted, storyStyles.phone360]}>
        <Story />
      </View>
    ),
  ],
}

/** On a small phone, 360 by 640 dp, the receipts are below the fold, and can be scrolled to. */
export const SmallWithReceipts: Story = { args: WithReceipts.args, decorators: Small.decorators }

/** The same with the keyboard up: the name comes into view, and the receipts can be scrolled to. */
export const NamingWithReceipts: Story = {
  args: { ...WithReceipts.args, isKeyboardShown: true },
  decorators: NamingNarrow.decorators,
}

/** Add one, take one off, and Undo. */
export const TakeOffReceipts: Story = {
  args: MIXER,
  decorators: [lifted],
  render: function TakeOffStory(args) {
    const [receipts, setReceipts] = useState(THREE_RECEIPTS)

    function takeOff(id: number) {
      const before = receipts
      setReceipts(receipts.filter((receipt) => receipt.id !== id))
      showToast({ message: RECEIPT_TAKEN_OFF, action: { label: 'Undo', onPress: () => setReceipts(before) } })
    }

    function add() {
      const next = FIVE_RECEIPTS.find(({ id }) => receipts.every((receipt) => receipt.id !== id))
      if (next && receipts.length < MAX_RECEIPTS) setReceipts([...receipts, next])
    }

    return (
      <ManualEntryView
        {...args}
        receipts={{ receipts, onAdd: add, onTakeOff: takeOff }}
      />
    )
  },
}

const storyStyles = StyleSheet.create((_theme, rt) => ({
  // The whole screen at the phone's width: over the canvas's padding, with the view's insets cut off (the
  // gallery is already below the status bar). A fixed height: the room Storybook leaves can change.
  frame: {
    height: FRAME_HEIGHT,
    margin: -16,
    overflow: 'hidden',
  },
  withoutInsets: {
    flex: 1,
    marginTop: -rt.insets.top,
    marginBottom: -rt.insets.bottom,
  },
  // Above the keyboard the view has no bottom inset, so there is none to cut off.
  aboveKeyboard: {
    flex: 1,
    marginBottom: rt.insets.bottom,
  },
  smallAboveKeyboard: {
    width: 360,
    height: 350 + rt.insets.top,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
  small: {
    width: 360,
    height: 640,
  },
  lifted: {
    height: screenFrame(FRAME_HEIGHT, rt.screen.height) + LIFT + rt.insets.top + rt.insets.bottom,
    marginTop: -LIFT,
  },
  phone360: {
    width: 360,
  },
}))
