import { SOURCES } from '@/theme/expense-tokens'
import type { ExpenseDetail } from '@/types/expense'
import type { ReadScreenshot } from '@/types/screenshot'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Text } from '@/ui/atoms/text/text'
import { ActionPair } from '@/ui/molecules/action-pair/action-pair'
import { KeyValueList, type KeyValueItem } from '@/ui/molecules/key-value-list/key-value-list'
import { ScreenshotCard } from '@/ui/molecules/screenshot-card/screenshot-card'
import { SourceMessageCard } from '@/ui/molecules/source-message-card/source-message-card'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { RecategoriseSheet, type RecategoriseState } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { formatExpenseMoment } from '@/utils/date/format-expense-moment'
import { expenseSourceText } from '@/utils/expense/expense-source-text'
import { expenseTitle, isTypedWithoutName } from '@/utils/expense/expense-title'
import { formatAccount } from '@/utils/expense/format-account'
import { formatAmount } from '@/utils/formatter/format-amount'
import { formatShare } from '@/utils/formatter/format-share'
import { ArrowLeft, Landmark, MessageSquareText, Trash2 } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { styles } from './expense-detail-view.styles'

export interface ExpenseDetailViewProps {
  expense: ExpenseDetail
  /** The payment screenshot kept with it (82). */
  screenshot?: ReadScreenshot | null
  /** The screenshot brought the expense, and no SMS, statement or typing did: Source says so. */
  isFromScreenshot?: boolean
  /** Opens the whole screenshot (83). */
  onOpenScreenshot?: () => void
  /** The delete question is open. */
  confirmingDelete?: boolean
  onBack: () => void
  /** The bin: asks before deleting. */
  onDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
  /** Opens the Recategorise sheet. */
  onRecategorise: () => void
  /** The Recategorise sheet (60). */
  recategorise: RecategoriseState
  onEdit: () => void
}

function facts(expense: ExpenseDetail, isFromScreenshot: boolean): KeyValueItem[] {
  const source = SOURCES[expense.source === 'email' ? 'sms' : expense.source].label
  const account = formatAccount(expense.bank, expense.account)
  const share = formatShare(expense.amount, expense.monthTotal)
  const month = expense.occurredAt.toLocaleDateString('en-US', { month: 'long' })
  return [
    { label: 'Category', value: expense.categoryName },
    { label: 'Source', value: isFromScreenshot ? 'Read from screenshot' : source },
    ...(account ? [{ label: 'Account', value: account }] : []),
    ...(expense.upiReference ? [{ label: 'UPI reference', value: expense.upiReference }] : []),
    ...(share ? [{ label: `Share of ${month}`, value: share }] : []),
  ]
}

/**
 * One expense (10, 58, 82): what, how much, when, where it came from, Recategorise (60) and Edit. The bin asks
 * first (61).
 */
export function ExpenseDetailView({
  expense,
  screenshot,
  isFromScreenshot = false,
  onOpenScreenshot,
  confirmingDelete = false,
  onBack,
  onDelete,
  onCancelDelete,
  onConfirmDelete,
  onRecategorise,
  recategorise,
  onEdit,
}: ExpenseDetailViewProps) {
  const amount = formatAmount(expense.amount)
  const message = expenseSourceText(expense)
  const title = expenseTitle(expense)
  const from = isTypedWithoutName(expense) ? '' : ` from ${expense.merchantName}`

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.bar}>
          <IconButton
            testID='expense-detail-back'
            icon={ArrowLeft}
            accessibilityLabel='Back'
            onPress={onBack}
          />
          <IconButton
            testID='expense-detail-delete'
            icon={Trash2}
            accessibilityLabel='Delete expense'
            color='iconSubtle'
            iconSize={19}
            onPress={onDelete}
          />
        </View>
        <View style={styles.body}>
          <CategoryTile
            testID='expense-detail-tile'
            look={expenseCategoryLook(expense)}
            size={46}
            style={styles.tile}
          />
          <View
            testID='expense-detail-amount'
            accessible
            accessibilityLabel={`₹${amount}`}
            style={styles.amount}
          >
            <Text
              variant='headingMd'
              tone='subtle'
            >
              ₹
            </Text>
            <Text variant='amountXl'>{amount}</Text>
          </View>
          <Text
            variant='titleLg'
            accessibilityRole='header'
            style={styles.merchant}
          >
            {title}
          </Text>
          <Text
            variant='caption'
            tone='muted'
            style={styles.when}
          >
            {/* Statements have dates but no times. */}
            {formatExpenseMoment(expense.occurredAt, expense.source !== 'statement')}
          </Text>
          <KeyValueList
            testID='expense-detail-facts'
            items={facts(expense, isFromScreenshot)}
            style={styles.facts}
          />
          {message ? (
            <SourceMessageCard
              testID='expense-detail-message'
              icon={message.kind === 'sms' ? MessageSquareText : Landmark}
              heading={message.kind === 'sms' ? 'Parsed from this message' : 'Parsed from this statement line'}
              text={message.text}
              footnote='Kept encrypted on this phone'
              style={styles.message}
            />
          ) : null}
          {screenshot ? (
            <ScreenshotCard
              testID='expense-detail-screenshot'
              {...screenshot}
              footnote='Kept encrypted on this phone'
              onPress={onOpenScreenshot}
              style={styles.message}
            />
          ) : null}
          <ActionPair
            testID='expense-detail-actions'
            secondary={{ label: 'Recategorise', onPress: onRecategorise, testID: 'expense-detail-recategorise' }}
            primary={{ label: 'Edit', onPress: onEdit, testID: 'expense-detail-edit' }}
            style={styles.actions}
          />
        </View>
        <ToastRoom />
      </ScrollView>
      <ConfirmDialog
        testID='expense-delete-dialog'
        visible={confirmingDelete}
        onClose={onCancelDelete}
        onConfirm={onConfirmDelete}
        title='Delete expense?'
        message={`Delete this expense of ₹${amount}${from}? It comes off your totals straight away.`}
        confirmLabel='Delete'
        destructive
      />
      <RecategoriseSheet
        {...recategorise}
        merchantName={title}
        currentCategoryId={expense.categoryId ?? null}
      />
    </View>
  )
}
