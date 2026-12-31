import type { StatementImport } from '@/db/schema'
import { countReceiptsToLose } from '@/hooks/use-expense-receipts'
import { useStatementImports, useUndoStatementImport } from '@/hooks/use-statement-imports'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { PastImportsView } from '@/ui/organisms/past-imports-view/past-imports-view'
import { useRouter } from 'expo-router'
import { useState } from 'react'

const NOT_UNDONE = { message: 'Couldn’t undo the import', tone: 'warning' } as const

/** Past imports, each with Undo import, which asks first. */
export function StatementImportsScreen() {
  const router = useRouter()
  const { data, isLoadingError, refetch } = useStatementImports()
  const undo = useUndoStatementImport()
  const [confirming, setConfirming] = useState<StatementImport | null>(null)
  const [confirmingReceipts, setConfirmingReceipts] = useState(0)

  /** The receipts of its expenses go with them, for good: counted now, so that the question is right. */
  async function askUndo(record: StatementImport) {
    try {
      setConfirmingReceipts(await countReceiptsToLose(record.id))
      setConfirming(record)
    } catch (error) {
      console.warn('The receipts of an import were not counted', error)
      showToast(NOT_UNDONE)
    }
  }

  function confirmUndo() {
    if (!confirming) return
    setConfirming(null)
    undo.mutate(confirming.id, {
      onError: () => showToast(NOT_UNDONE),
    })
  }

  return (
    <PastImportsView
      imports={data}
      failed={isLoadingError}
      confirmingUndo={confirming}
      confirmingReceipts={confirmingReceipts}
      undoingId={undo.isPending ? undo.variables : null}
      onBack={() => router.back()}
      onUndo={askUndo}
      onCancelUndo={() => setConfirming(null)}
      onConfirmUndo={confirmUndo}
      // Back to the import screen when Past imports was opened from it, else in place of Past imports.
      onImport={() => router.dismissTo('/(shared)/import-statement')}
      onRetry={() => refetch()}
    />
  )
}
