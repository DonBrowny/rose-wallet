import type { Expense } from '@/types/expense'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryField } from '@/ui/molecules/category-field/category-field'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SourceMessageCard } from '@/ui/molecules/source-message-card/source-message-card'
import { NAME_FIELD, NAME_MAX_LENGTH } from '@/ui/organisms/manual-entry-view/name-field'
import { RecategoriseSheet, type RecategoriseState } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { CategoryLook } from '@/utils/category/category-look'
import { formatShortMoment } from '@/utils/date/format-expense-moment'
import { expenseSourceText } from '@/utils/expense/expense-source-text'
import { expenseTitle, UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { IndianRupee, Landmark, MessageSquareText, Store } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { styles } from './expense-edit-view.styles'

export interface ExpenseEditViewProps {
  /** The expense as saved: for the message it was read from. */
  expense: Expense
  merchant: string
  /** The category the expense will be saved with; id null when it has none. */
  category: { id: number | null; name: string; look: CategoryLook }
  amount: string
  onChangeMerchant: (value: string) => void
  /** The Category field: opens the Recategorise sheet. */
  onPressCategory: () => void
  /** The Recategorise sheet (60). Its Move sets the category; Save saves it. */
  recategorise: RecategoriseState
  onChangeAmount: (value: string) => void
  onBack: () => void
  onSave: () => void
  /** Save is off: the amount is not a number above zero, or the save is under way. */
  saveDisabled?: boolean
}

/** Edit an expense (59): merchant (or what it was, if typed in), category and amount, the message below, and Save. */
export function ExpenseEditView({
  expense,
  merchant,
  category,
  amount,
  onChangeMerchant,
  onPressCategory,
  recategorise,
  onChangeAmount,
  onBack,
  onSave,
  saveDisabled = false,
}: ExpenseEditViewProps) {
  const source = expenseSourceText(expense)
  const isSms = source?.kind === 'sms'
  const isTyped = expense.source === 'manual'
  // A typed expense with no name goes by the category it will be saved with.
  const unnamedTitle = isTyped
    ? expenseTitle({ source: 'manual', merchantName: UNKNOWN_MERCHANT, categoryName: category.name })
    : expense.merchantName

  return (
    <KeyboardAvoidingView
      behavior='padding'
      style={styles.container}
    >
      <AppBar
        title='Edit expense'
        onBack={onBack}
      />
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.fields}>
          <TextField
            testID='edit-merchant'
            {...(isTyped
              ? // A merchant found by name may be longer: the field must not cut it.
                { ...NAME_FIELD, maxLength: Math.max(NAME_MAX_LENGTH, expense.merchantName.length) }
              : { label: 'Merchant' })}
            leadingIcon={Store}
            value={merchant}
            onChangeText={onChangeMerchant}
          />
          <CategoryField
            testID='edit-category'
            label='Category'
            value={category.name}
            look={category.look}
            onPress={onPressCategory}
          />
          <TextField
            testID='edit-amount'
            label='Amount'
            leadingIcon={IndianRupee}
            keyboardType='decimal-pad'
            value={amount}
            onChangeText={onChangeAmount}
          />
          {source ? (
            <View style={styles.source}>
              <SectionLabel title={isSms ? 'From this SMS' : 'From this statement'} />
              <SourceMessageCard
                testID='edit-message'
                form='edit'
                icon={isSms ? MessageSquareText : Landmark}
                title={source.from ?? (isSms ? 'SMS' : 'Bank statement')}
                date={formatShortMoment(expense.occurredAt, isSms)}
                text={source.text}
                footnote={
                  isSms
                    ? 'The message stays as it arrived; only this expense changes.'
                    : 'The line stays as it was imported; only this expense changes.'
                }
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <FooterActionBar
        testID='edit-footer'
        primary={{ label: 'Save', onPress: onSave, disabled: saveDisabled, testID: 'edit-save' }}
      />
      <RecategoriseSheet
        {...recategorise}
        merchantName={merchant.trim() || unnamedTitle}
        currentCategoryId={category.id}
      />
    </KeyboardAvoidingView>
  )
}
