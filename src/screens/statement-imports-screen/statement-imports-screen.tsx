import type { StatementImport } from '@/db/schema'
import { useStatementImports, useUndoStatementImport } from '@/hooks/use-statement-imports'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { PastImportsView } from '@/ui/organisms/past-imports-view/past-imports-view'
import { useRouter } from 'expo-router'
import { useState } from 'react'

/** Past imports, each with Undo import, which asks first. */
export function StatementImportsScreen() {
  const router = useRouter()
  const { data, isLoadingError, refetch } = useStatementImports()
  const undo = useUndoStatementImport()
  const [confirming, setConfirming] = useState<StatementImport | null>(null)

  function confirmUndo() {
    if (!confirming) return
    setConfirming(null)
    undo.mutate(confirming.id, {
      onError: () => showToast({ message: 'Couldn’t undo the import', tone: 'warning' }),
    })
  }

  return (
    <PastImportsView
      imports={data}
      failed={isLoadingError}
      confirmingUndo={confirming}
      undoingId={undo.isPending ? undo.variables : null}
      onBack={() => router.back()}
      onUndo={setConfirming}
      onCancelUndo={() => setConfirming(null)}
      onConfirmUndo={confirmUndo}
      // Back to the import screen when Past imports was opened from it, else in place of Past imports.
      onImport={() => router.dismissTo('/(shared)/import-statement')}
      onRetry={() => refetch()}
    />
  )
}
