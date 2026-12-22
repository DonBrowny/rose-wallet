import { getDrizzleDb } from '@/services/database/db'
import { exportExpensesCsv } from '@/services/export/export-expenses-csv'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { useMutation } from '@tanstack/react-query'

export const EXPORT_FAILED_MESSAGE = 'Couldn’t export your expenses. Try again.'
export const NOTHING_TO_EXPORT_MESSAGE = 'Nothing to export yet'

export function exportedMessage(rows: number): string {
  return `Exported ${rows.toLocaleString('en-IN')} ${rows === 1 ? 'row' : 'rows'} as CSV`
}

/** Exports every expense as a CSV through the share sheet, and says how it went in a toast. A second tap waits. */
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
