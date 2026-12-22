import { useDeleteStatementTemplate, useStatementTemplates } from '@/hooks/use-statement-templates'
import type { UserStatementTemplate } from '@/services/statement-import/statement-templates'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { StatementTemplatesView } from '@/ui/organisms/statement-templates-view/statement-templates-view'
import { useRouter } from 'expo-router'
import { useState } from 'react'

/** Statement templates: New, Edit and Edit a copy open the import screen's template mode; Delete asks first. */
export function StatementTemplatesScreen() {
  const router = useRouter()
  const { data, isLoadingError, refetch } = useStatementTemplates()
  const remove = useDeleteStatementTemplate()
  const [confirming, setConfirming] = useState<UserStatementTemplate | null>(null)

  function openBuilder(templateId: string) {
    router.push({ pathname: '/(shared)/import-statement', params: { template: templateId } })
  }

  function confirmDelete() {
    if (!confirming) return
    setConfirming(null)
    remove.mutate(confirming.rowId, {
      onError: () => showToast({ message: 'Couldn’t delete the template', tone: 'warning' }),
    })
  }

  return (
    <StatementTemplatesView
      templates={data}
      failed={isLoadingError}
      confirmingDelete={confirming}
      deletingRowId={remove.isPending ? remove.variables : null}
      onBack={() => router.back()}
      onNew={() => openBuilder('new')}
      onEdit={openBuilder}
      onEditCopy={openBuilder}
      onDelete={setConfirming}
      onCancelDelete={() => setConfirming(null)}
      onConfirmDelete={confirmDelete}
      onRetry={() => refetch()}
    />
  )
}
