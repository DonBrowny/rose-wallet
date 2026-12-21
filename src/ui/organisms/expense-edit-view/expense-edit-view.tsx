import type { Expense } from '@/types/expense'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SourceMessageCard } from '@/ui/molecules/source-message-card/source-message-card'
import { formatShortMoment } from '@/utils/date/format-expense-moment'
import { expenseSourceText } from '@/utils/expense/expense-source-text'
import { IndianRupee, Landmark, MessageSquareText, Store, Tag } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { styles } from './expense-edit-view.styles'

export interface ExpenseEditViewProps {
  /** The expense as saved: for the message it was read from. */
  expense: Expense
  merchant: string
  /** A text field until the Recategorise sheet is built (#108). */
  category: string
  amount: string
  onChangeMerchant: (value: string) => void
  onChangeCategory: (value: string) => void
  onChangeAmount: (value: string) => void
  onBack: () => void
  onSave: () => void
  /** Save is off: the amount is not a number above zero, or the save is under way. */
  saveDisabled?: boolean
}

/** Edit an expense (59): merchant, category and amount, with the message below, and Save. */
export function ExpenseEditView({
  expense,
  merchant,
  category,
  amount,
  onChangeMerchant,
  onChangeCategory,
  onChangeAmount,
  onBack,
  onSave,
  saveDisabled = false,
}: ExpenseEditViewProps) {
  const source = expenseSourceText(expense)
  const isSms = source?.kind === 'sms'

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
            label='Merchant'
            leadingIcon={Store}
            value={merchant}
            onChangeText={onChangeMerchant}
          />
          <TextField
            testID='edit-category'
            label='Category'
            leadingIcon={Tag}
            value={category}
            onChangeText={onChangeCategory}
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
                title={isSms ? (source.sender ?? 'SMS') : 'Bank statement'}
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
    </KeyboardAvoidingView>
  )
}
