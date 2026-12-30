import { Button } from '@/ui/atoms/button/button'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { Text } from '@/ui/atoms/text/text'
import { AmountKeypad } from '@/ui/molecules/amount-keypad/amount-keypad'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryChips } from '@/ui/molecules/category-chips/category-chips'
import { ReceiptDrafts, type ReceiptDraftsProps } from '@/ui/molecules/receipt-drafts/receipt-drafts'
import { SavingOverlay } from '@/ui/molecules/saving-overlay/saving-overlay'
import { useToastFooter } from '@/ui/molecules/toast/toast-footer'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatTypedAmount, type AmountKey } from '@/utils/expense/type-amount'
import { X } from 'lucide-react-native'
import { useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { NAME_ROOM, styles } from './manual-entry-view.styles'
import { NAME_FIELD } from './name-field'

export interface ManualEntryViewProps {
  /** The amount typed so far, "" for none (typeAmount). */
  amount: string
  onAmountKey: (key: AmountKey) => void
  /** The amount is tapped while the phone's keyboard is up: closes the keyboard, so the keypad comes back. */
  onPressAmount: () => void
  /** The time now: under an amount, it says when the expense will be saved. */
  now: Date
  /** The chips. With none, the expense is saved uncategorized. */
  categories: PickerCategory[]
  categoryId: number | null
  onSelectCategory: (id: number) => void
  /** What it was; may be blank. */
  name: string
  onChangeName: (name: string) => void
  /** The receipts that are saved with it, and the place to add one (96, 97). Left out, the screen has neither. */
  receipts?: Pick<ReceiptDraftsProps, 'receipts' | 'adding' | 'onAdd' | 'onTakeOff'>
  /** The phone's keyboard is up, for the name: it takes the keypad's place. */
  isKeyboardShown?: boolean
  /** The save is under way or done: Save is off, so the expense is saved once. */
  isSaving?: boolean
  /** Lies over the whole screen while a save takes a while, with what it waits for. Null, and the screen is free. */
  savingOverlay?: { note?: string } | null
  onBack: () => void
  onSave: () => void
}

/** Type in an expense (11): the amount on a keypad, its category, what it was, and Save. */
export function ManualEntryView({
  amount,
  onAmountKey,
  onPressAmount,
  now,
  categories,
  categoryId,
  onSelectCategory,
  name,
  onChangeName,
  receipts,
  isKeyboardShown = false,
  isSaving = false,
  savingOverlay = null,
  onBack,
  onSave,
}: ManualEntryViewProps) {
  const hasAmount = Number(amount) > 0
  const shownAmount = formatTypedAmount(amount)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  /** How high the scroll is, and where the name's field ends in it. Android tells the two in either order. */
  const room = useRef(0)
  const nameEnd = useRef(0)
  const keepToastsAbove = useToastFooter()
  const hasReceipts = receipts !== undefined && receipts.receipts.length + (receipts.adding ?? 0) > 0
  const hadReceipts = useRef(hasReceipts)

  // On a small phone the first receipt comes below the fold, where the user has just tapped a lower row.
  function showFirstReceipt() {
    if (hasReceipts && !hadReceipts.current) scrollRef.current?.scrollToEnd({ animated: false })
    hadReceipts.current = hasReceipts
  }

  // On a small phone the keyboard leaves little room: the name must not end up below it, nor above it when receipts
  // come after it.
  function keepNameInView() {
    if (!isKeyboardShown) return
    if (!receipts) scrollRef.current?.scrollToEnd({ animated: false })
    else if (room.current > 0 && nameEnd.current > 0) {
      const y = Math.max(0, nameEnd.current + NAME_ROOM - room.current)
      scrollRef.current?.scrollTo({ y, animated: false })
    }
  }

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        testID='entry-form'
        behavior='padding'
        importantForAccessibility={savingOverlay ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={savingOverlay !== null}
        style={styles.container}
      >
        <AppBar
          title='New expense'
          backIcon={X}
          onBack={onBack}
        />
        {/* Outside the scroll, so the amount stays in view while the name is typed. */}
        <View style={styles.top}>
          <Pressable
            testID='entry-amount'
            accessibilityLabel={`Amount, ₹${shownAmount}`}
            // TalkBack reads the amount as it is typed.
            accessibilityLiveRegion='polite'
            // A button only while it does something: bring the keypad back.
            accessibilityRole={isKeyboardShown ? 'button' : undefined}
            accessibilityHint={isKeyboardShown ? 'Shows the keypad' : undefined}
            focusable={isKeyboardShown}
            onPress={isKeyboardShown ? onPressAmount : undefined}
            style={styles.amount}
          >
            <Text
              variant='headingMd'
              tone='subtle'
            >
              ₹
            </Text>
            <View style={styles.number}>
              <Text
                variant='amountXl'
                numberOfLines={1}
                adjustsFontSizeToFit
                style={amount === '' ? styles.emptyAmount : undefined}
              >
                {shownAmount}
              </Text>
            </View>
          </Pressable>
          <Text
            testID='entry-hint'
            variant='meta'
            tone='subtle'
            align='center'
            style={styles.hint}
          >
            {hasAmount ? formatExpenseDay(now, now) : 'Enter an amount'}
          </Text>
        </View>
        <ScrollView
          ref={scrollRef}
          testID='entry-scroll'
          onLayout={({ nativeEvent }) => {
            room.current = nativeEvent.layout.height
            keepNameInView()
          }}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps='handled'
          showsVerticalScrollIndicator={false}
        >
          {categories.length > 0 ? (
            <CategoryChips
              testID='entry-category'
              categories={categories}
              selectedId={categoryId}
              onSelect={onSelectCategory}
            />
          ) : null}
          <View
            testID='entry-name-place'
            onLayout={({ nativeEvent: { layout } }) => {
              nameEnd.current = layout.y + layout.height
              if (receipts) keepNameInView()
            }}
          >
            <TextField
              testID='entry-name'
              {...NAME_FIELD}
              value={name}
              onChangeText={onChangeName}
            />
          </View>
          {receipts ? (
            <View
              testID='entry-receipts-place'
              onLayout={showFirstReceipt}
            >
              <ReceiptDrafts
                testID='entry-receipts'
                {...receipts}
              />
            </View>
          ) : null}
        </ScrollView>
        {isKeyboardShown ? null : (
          <AmountKeypad
            onKey={onAmountKey}
            style={styles.keypad}
          />
        )}
        <View
          testID='entry-footer'
          onLayout={keepToastsAbove}
          style={styles.footer(isKeyboardShown)}
        >
          <Button
            testID='entry-save'
            label={savingOverlay ? 'Saving…' : 'Save expense'}
            fullWidth
            disabled={!hasAmount || isSaving}
            onPress={onSave}
          />
        </View>
      </KeyboardAvoidingView>
      {savingOverlay ? (
        <SavingOverlay
          testID='entry-saving'
          title='Saving your expense…'
          note={savingOverlay.note}
        />
      ) : null}
    </View>
  )
}
