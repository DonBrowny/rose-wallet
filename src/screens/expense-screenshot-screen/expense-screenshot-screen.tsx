import { useExpenseScreenshot, useRemoveScreenshot } from '@/hooks/use-expense-screenshot'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ExpenseScreenshotView } from '@/ui/organisms/expense-screenshot-view/expense-screenshot-view'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { BackHandler } from 'react-native'

/**
 * The whole payment screenshot of an expense, from the part of it on Expense detail. Back leads to the expense, also
 * when a link opened this screen. So does the bin, once the screenshot is gone.
 */
export function ExpenseScreenshotScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const expense = useGetExpenseDetail(id)
  const screenshot = useExpenseScreenshot(id)
  const removeScreenshot = useRemoveScreenshot()
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  // Only a read that has ended tells: after a delete and its Undo, the expense is still remembered as gone until then. An
  // id that is no number is never read.
  const isExpenseGone = !expense.isFetching && !expense.data
  const isGone = isExpenseGone || (!screenshot.isFetching && !screenshot.data)

  const goToExpense = useCallback(
    () => router.dismissTo({ pathname: '/(shared)/expense/[id]', params: { id } }),
    [router, id]
  )

  // Android Back does what the on-screen Back does. An open question closes itself on it.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        goToExpense()
        return true
      })
      return () => subscription.remove()
    }, [goToExpense])
  )

  // Nothing to show: it was just removed, its file is lost, or a link named an expense without one. Only while the user
  // sees this screen, or it would close the one over it.
  useFocusEffect(
    useCallback(() => {
      if (isExpenseGone) router.dismissTo('/')
      else if (isGone) goToExpense()
    }, [router, isExpenseGone, isGone, goToExpense])
  )

  if (!expense.data || !screenshot.data) return null

  function confirmRemove() {
    if (removeScreenshot.isPending) return
    removeScreenshot.mutate(id, {
      onError: () => {
        setConfirmingRemove(false)
        showToast({ message: 'Couldn’t remove the screenshot', tone: 'warning' })
      },
    })
  }

  return (
    <ExpenseScreenshotView
      image={screenshot.data.image}
      reading={screenshot.data.reading}
      amount={expense.data.amount}
      confirmingRemove={confirmingRemove}
      onBack={goToExpense}
      onRemove={() => setConfirmingRemove(true)}
      onCancelRemove={() => setConfirmingRemove(false)}
      onConfirmRemove={confirmRemove}
    />
  )
}
