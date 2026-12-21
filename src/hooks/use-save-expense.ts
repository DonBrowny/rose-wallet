import { TRANSACTION_TYPE } from '@/db/schema'
import { saveExpense } from '@/services/database/save-expense'
import type { SmsSaveMatch } from '@/services/transaction-ingest/save-sms-transaction'
import type { ReviewTxn } from '@/types/sms-parsing'
import { sameTransactionQuestion } from '@/utils/expense/same-transaction-question'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-native'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { removeReviewedSmsFromCache } from './use-sms-transactions'

interface SaveExpenseParams {
  transaction: ReviewTxn
  amount: number
  merchantName: string
  categoryName: string
}

/** Ask inline whether the SMS is a transaction already in the ledger. "Same" is the default. */
export function askSameTransaction(match: SmsSaveMatch): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Already recorded?',
      sameTransactionQuestion(match),
      [
        { text: 'Different', onPress: () => resolve(false) },
        { text: 'Same', style: 'default', isPreferred: true, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(true) }
    )
  })
}

async function saveExpenseWithPattern(params: SaveExpenseParams) {
  const { transaction, amount, merchantName, categoryName } = params

  return saveExpense(
    {
      smsId: transaction.smsId,
      smsDate: transaction.date,
      smsSender: transaction.sender,
      smsBody: transaction.body,
      merchantName: merchantName || transaction.merchantRaw || 'Unknown',
      categoryName: categoryName || 'Other',
      patternId: transaction.patternId,
      amount,
      currency: 'INR',
      type: TRANSACTION_TYPE.Debit,
    },
    { confirmSameTransaction: askSameTransaction }
  )
}

export function useSaveExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: saveExpenseWithPattern,
    onSuccess: async (_result, { transaction }) => {
      invalidateExpenseQueries(queryClient)

      await removeReviewedSmsFromCache(queryClient, transaction.smsId)
    },
  })
}
