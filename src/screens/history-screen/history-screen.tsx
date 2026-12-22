import { useExportCsv } from '@/hooks/use-export-csv'
import { useGetMonthlyTotals } from '@/hooks/use-get-monthly-totals'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useToday } from '@/hooks/use-today'
import { HistoryView } from '@/ui/organisms/history-view/history-view'
import { useRouter } from 'expo-router'

export function HistoryScreen() {
  const router = useRouter()
  const now = useToday()
  const { monthlyBudget } = useMonthlyBudget()
  const totals = useGetMonthlyTotals(now)
  const { exportCsv, isExporting } = useExportCsv()

  return (
    <HistoryView
      now={now}
      budget={monthlyBudget}
      totals={totals.data}
      failed={totals.isLoadingError}
      onBack={() => router.back()}
      onOpenMonth={(year, month) => router.push({ pathname: '/(shared)/expenses', params: { year, month } })}
      onRetry={() => totals.refetch()}
      onExport={exportCsv}
      isExporting={isExporting}
    />
  )
}
