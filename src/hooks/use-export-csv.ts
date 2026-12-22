import { getDrizzleDb } from '@/services/database/db'
import { exportExpensesCsv } from '@/services/export/export-expenses-csv'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { useMutation } from '@tanstack/react-query'

export const EXPORT_FAILED_MESSAGE = 'Couldn’t export your expenses. Try again.'
export const NOTHING_TO_EXPORT_MESSAGE = 'Nothing to export yet'

/** True whether or not a target was picked: Android doesn't say when the share sheet is closed without one. */
export function exportedMessage(rows: number): string {
  return `CSV ready: ${rows.toLocaleString('en-IN')} ${rows === 1 ? 'row' : 'rows'}`
}

/** Exports every expense as a CSV through the share sheet, and says how many rows it has in a toast. A second tap waits. */
export function useExportCsv() {
  const mutation = useMutation({
    mutationFn: () => exportExpensesCsv(getDrizzleDb(), new Date()),
    onSuccess: (rows) => showToast({ message: rows > 0 ? exportedMessage(rows) : NOTHING_TO_EXPORT_MESSAGE }),
    onError: () => showToast({ message: EXPORT_FAILED_MESSAGE, tone: 'warning' }),
  })

  return {
    isExporting: mutation.isPending,
    exportCsv: () => {
      if (!mutation.isPending) mutation.mutate()
    },
  }
}
