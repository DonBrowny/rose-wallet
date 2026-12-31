import { useReceiptsList } from '@/hooks/use-receipts-list'
import { useSettingsBelow } from '@/hooks/use-settings-below'
import { ReceiptsView } from '@/ui/organisms/receipts-view/receipts-view'
import { groupExpensesByMonth } from '@/utils/receipt/group-expenses-by-month'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useRef } from 'react'

/** Settings › Receipts: every expense that has one, whatever its age. It is the one way to those older than six months. */
export function ReceiptsScreen() {
  const router = useRouter()
  const { data: expenses, isLoadingError, refetch } = useReceiptsList()
  const months = useMemo(() => expenses && groupExpensesByMonth(expenses), [expenses])
  const isOpening = useRef(false)
  useSettingsBelow()

  useFocusEffect(
    useCallback(() => {
      isOpening.current = false
    }, [])
  )

  function openExpense(id: number) {
    // The second tap of a double tap.
    if (isOpening.current) return
    isOpening.current = true
    router.push({ pathname: '/(shared)/expense/[id]', params: { id } })
  }

  return (
    <ReceiptsView
      months={months}
      failed={isLoadingError}
      onBack={() => router.back()}
      onOpenExpense={openExpense}
      onRetry={() => refetch()}
    />
  )
}
