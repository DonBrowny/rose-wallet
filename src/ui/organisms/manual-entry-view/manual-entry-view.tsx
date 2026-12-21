import { Button } from '@/ui/atoms/button/button'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { Text } from '@/ui/atoms/text/text'
import { AmountKeypad } from '@/ui/molecules/amount-keypad/amount-keypad'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryChips } from '@/ui/molecules/category-chips/category-chips'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { formatTypedAmount, type AmountKey } from '@/utils/expense/type-amount'
import { X } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { styles } from './manual-entry-view.styles'

export interface ManualEntryViewProps {
  /** The amount typed so far, "" for none (typeAmount). */
  amount: string
  onAmountKey: (key: AmountKey) => void
  /** The chips. With none, the expense is saved uncategorized. */
  categories: PickerCategory[]
  categoryId: number | null
  onSelectCategory: (id: number) => void
  /** What it was; may be blank. */
  name: string
  onChangeName: (name: string) => void
  /** The phone's keyboard is up, for the name: it takes the keypad's place. */
  isKeyboardShown?: boolean
  /** The save is under way or done: Save is off, so the expense is saved once. */
  isSaving?: boolean
  onBack: () => void
  onSave: () => void
}

/** Type in an expense (11): the amount on a keypad, its category, what it was, and Save. */
export function ManualEntryView({
  amount,
  onAmountKey,
  categories,
  categoryId,
  onSelectCategory,
  name,
  onChangeName,
  isKeyboardShown = false,
  isSaving = false,
  onBack,
  onSave,
}: ManualEntryViewProps) {
  const hasAmount = Number(amount) > 0
  const shownAmount = formatTypedAmount(amount)

  return (
    <KeyboardAvoidingView
      behavior='padding'
      style={styles.container}
    >
      <AppBar
        title='New expense'
        backIcon={X}
        onBack={onBack}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
      >
        <View>
          <View
            testID='entry-amount'
            accessible
            accessibilityLabel={`Amount, ₹${shownAmount}`}
            // TalkBack reads the amount as it is typed.
            accessibilityLiveRegion='polite'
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
                tone={hasAmount ? 'primary' : 'subtle'}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {shownAmount}
              </Text>
            </View>
          </View>
          <View style={styles.hint}>
            {hasAmount ? null : (
              <Text
                variant='meta'
                tone='subtle'
                align='center'
              >
                Enter an amount
              </Text>
            )}
          </View>
        </View>
        {categories.length > 0 ? (
          <CategoryChips
            testID='entry-category'
            categories={categories}
            selectedId={categoryId}
            onSelect={onSelectCategory}
          />
        ) : null}
        <TextField
          testID='entry-name'
          label='What was it?'
          placeholder='Optional'
          value={name}
          onChangeText={onChangeName}
        />
      </ScrollView>
      {isKeyboardShown ? null : (
        <AmountKeypad
          onKey={onAmountKey}
          style={styles.keypad}
        />
      )}
      <View style={styles.footer(isKeyboardShown)}>
        <Button
          testID='entry-save'
          label='Save expense'
          fullWidth
          disabled={!hasAmount || isSaving}
          onPress={onSave}
        />
      </View>
    </KeyboardAvoidingView>
  )
}
