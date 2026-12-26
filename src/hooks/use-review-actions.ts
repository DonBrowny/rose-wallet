import { SMS_MATCH_STATUS, TRANSACTION_TYPE } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { rejectMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { saveExpense, undoSaveExpense, type SavedExpense } from '@/services/database/save-expense'
import { updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { withSureSpends, type QueuedSpend } from '@/services/sms-parsing/review-queue'
import type { SmsSaveMatch } from '@/services/transaction-ingest/save-sms-transaction'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { sameTransactionQuestion } from '@/utils/expense/same-transaction-question'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Alert } from 'react-native'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { ALL_CATEGORIES_QUERY_KEY } from './use-categories'
import { CATEGORY_USAGE_QUERY_KEY } from './use-category-usage'
import { KNOWN_MERCHANTS_QUERY_KEY } from './use-known-merchants'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

const QUEUE = [SMS_TRANSACTIONS_QUERY_KEY]

interface Reviewed {
  txn: QueuedSpend
  /** Where it was in the queue. */
  index: number
  /** Set when it was added, not skipped. */
  saved?: SavedExpense
}

/** What the card showed when the user added it. */
export interface AddChoice {
  categoryName: string
  /** The user chose the category on this card. */
  isCategoryPicked: boolean
  /** The merchant the user said it is. */
  sameAsMerchantId?: number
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

/**
 * Add, Skip and Undo for the SMS review queue. Each resolves to whether it was done: one that fails says so in a
 * toast, and one called while another runs does nothing. Undo takes back the last Add or Skip only.
 */
export function useReviewActions() {
  const queryClient = useQueryClient()
  const isBusy = useRef(false)
  // A ref, because the Undo of a toast calls the undo() of an earlier render.
  const last = useRef<Reviewed | null>(null)
  const [canUndo, setCanUndo] = useState(false)

  function remember(reviewed: Reviewed | null) {
    last.current = reviewed
    setCanUndo(reviewed !== null)
  }

  // The list is changed in the cache, not read again: a refetch would match every message again after every card.
  // One that is under way is cancelled, or its older result would undo the change.
  async function changeQueue(change: (spends: QueuedSpend[]) => QueuedSpend[] | Promise<QueuedSpend[]>) {
    await queryClient.cancelQueries({ queryKey: QUEUE })
    queryClient.setQueryData(QUEUE, await change(queryClient.getQueryData<QueuedSpend[]>(QUEUE) ?? []))
  }

  async function takeOut(txn: QueuedSpend, saved?: SavedExpense) {
    const index = queryClient.getQueryData<QueuedSpend[]>(QUEUE)?.findIndex(({ smsId }) => smsId === txn.smsId) ?? 0
    remember({ txn, saved, index: Math.max(index, 0) })
    await changeQueue((spends) => {
      const others = spends.filter(({ smsId }) => smsId !== txn.smsId)
      // Rose learns from what was added, before the next card shows.
      return saved ? withSureSpends(others) : others
    })
  }

  function refreshLedger() {
    invalidateExpenseQueries(queryClient)
    queryClient.invalidateQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
    queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
  }

  // Before the next card shows: one from the same merchant is filed as this one, and its chips are the categories used
  // last.
  async function refetchSuggestions() {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY }),
      queryClient.refetchQueries({ queryKey: CATEGORY_USAGE_QUERY_KEY }),
    ])
  }

  async function run(failure: string, work: () => Promise<void>): Promise<boolean> {
    if (isBusy.current) return false
    isBusy.current = true
    try {
      await work()
      return true
    } catch (error) {
      console.warn(failure, error)
      showToast({ message: failure, tone: 'warning' })
      return false
    } finally {
      isBusy.current = false
    }
  }

  function add(txn: QueuedSpend, choice: AddChoice): Promise<boolean> {
    return run('Couldn’t add the expense', async () => {
      const saved = await saveExpense(
        {
          smsId: txn.smsId,
          smsDate: txn.date,
          smsSender: txn.sender,
          smsBody: txn.body,
          merchantName: txn.merchantRaw,
          ...choice,
          patternId: txn.patternId,
          amount: txn.amount,
          currency: 'INR',
          type: TRANSACTION_TYPE.Debit,
        },
        { confirmSameTransaction: askSameTransaction }
      )
      refreshLedger()
      await refetchSuggestions()
      await takeOut(txn, saved)
    })
  }

  /** Remembers that the name with this key is not the merchant's: not asked again, here or by a statement import. */
  function keepApart(key: string, merchantId: number): Promise<boolean> {
    return run('Couldn’t save your answer', async () => {
      await rejectMerchantAlias(getDrizzleDb(), key, merchantId)
      await queryClient.refetchQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
    })
  }

  function skip(txn: QueuedSpend): Promise<boolean> {
    return run('Couldn’t skip the message', async () => {
      await updateSmsMatchStatusByIds([txn.smsId], SMS_MATCH_STATUS.Ignored)
      await takeOut(txn)
    })
  }

  /** `toFront` brings it back as the first card; otherwise it goes where it was. */
  function undo({ toFront }: { toFront: boolean }): Promise<boolean> {
    return run('Couldn’t undo', async () => {
      const reviewed = last.current
      if (!reviewed) return
      const { txn, index, saved } = reviewed

      if (saved) {
        await undoSaveExpense(saved)
        refreshLedger()
        await refetchSuggestions()
      } else {
        await updateSmsMatchStatusByIds([txn.smsId], SMS_MATCH_STATUS.Unmatched)
      }
      remember(null)
      await changeQueue((spends) => {
        const others = spends.filter(({ smsId }) => smsId !== txn.smsId)
        const at = toFront ? 0 : index
        const all = [...others.slice(0, at), txn, ...others.slice(at)]
        return saved ? withSureSpends(all) : all
      })
    })
  }

  return { add, skip, keepApart, undo, canUndo }
}
