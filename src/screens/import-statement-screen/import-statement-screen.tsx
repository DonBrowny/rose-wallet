import { TemplateBuilder } from '@/components/template-builder/template-builder'
import { invalidateExpenseQueries } from '@/hooks/invalidate-expense-queries'
import { ALL_CATEGORIES_QUERY_KEY } from '@/hooks/use-categories'
import { useEntryCategories } from '@/hooks/use-entry-categories'
import { usePickerCategories } from '@/hooks/use-picker-categories'
import { STATEMENT_IMPORTS_QUERY_KEY } from '@/hooks/use-statement-imports'
import {
  useStatementImportStore,
  type StatementFlowPurpose,
  type StatementImportStep,
  type TemplateOrigin,
  type TemplateTarget,
} from '@/hooks/use-statement-import-store'
import { STATEMENT_TEMPLATES_QUERY_KEY } from '@/hooks/use-statement-templates'
import type { MerchantReviewItem } from '@/services/statement-import/import-merchant-review'
import type { StatementImportPlan, StatementImportReport } from '@/services/statement-import/import-statement'
import type { PickedStatementFile } from '@/services/statement-import/pick-statement-file'
import type { ReviewPair } from '@/services/statement-import/review-pairs'
import {
  ImportStatementView,
  type ImportActions,
  type ImportFile,
  type ImportMode,
  type ImportViewStep,
} from '@/ui/organisms/import-statement-view/import-statement-view'
import { formatDateRange } from '@/utils/date/format-date-range'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { formatMaskedAccount } from '@/utils/formatter/format-masked-account'
import { importBackAction } from '@/utils/statement-import/import-back'
import { statementFileKind } from '@/utils/statement-file/statement-file-kind'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { BackHandler } from 'react-native'

const ORIGINS: Record<TemplateOrigin, string> = {
  'built-in': 'Built in',
  copy: 'Your copy · replaces the built-in one',
  own: 'Your template',
}

function statementPeriod(plan: StatementImportPlan): { start: Date | null; end: Date | null } {
  const dates = plan.input.rows.map((row) => row.date).sort()
  if (dates.length === 0) return { start: null, end: null }
  return { start: localDateFromCalendarDate(dates[0]), end: localDateFromCalendarDate(dates[dates.length - 1]) }
}

function fileChip(file: PickedStatementFile | null, ...details: (string | null)[]): ImportFile | null {
  if (!file) return null
  return { name: file.name, detail: [statementFileKind(file.name), ...details].filter(Boolean).join(' · ') }
}

function rowsLabel(count: number | null): string | null {
  if (count === null) return null
  return `${count.toLocaleString('en-IN')} ${count === 1 ? 'row' : 'rows'}`
}

interface FlowState {
  step: StatementImportStep
  file: PickedStatementFile | null
  rowCount: number | null
  plan: StatementImportPlan | null
  reviewPairs: ReviewPair[]
  separate: number[]
  report: StatementImportReport | null
  merchants: MerchantReviewItem[]
  sheetRows: StatementCell[][] | null
}

/** The view's step for the store's. The template builder is drawn by the screen. */
function viewStep(state: FlowState, builder: () => ImportViewStep): ImportViewStep {
  const { step, file, rowCount, plan, report } = state
  switch (step.kind) {
    case 'pick':
      return { kind: 'start', notice: step.notice }
    case 'reading':
      return { kind: 'working', stage: 0, file: fileChip(file) }
    case 'planning':
      return { kind: 'working', stage: 1, file: fileChip(file, rowsLabel(rowCount)) }
    case 'importing':
      return { kind: 'working', stage: 2, file: fileChip(file, rowsLabel(rowCount)) }
    case 'password':
      return { kind: 'password', fileName: file?.name ?? 'This file', wrong: step.wrongPassword }
    case 'unsupported-encryption':
      return { kind: 'cant-open', file: fileChip(file, 'protected') ?? { name: 'This file', detail: 'protected' } }
    case 'choose-template':
      return {
        kind: 'which',
        file: fileChip(file) ?? { name: 'This file', detail: '' },
        templates: step.templates.map((template) => ({
          value: template.id,
          label: template.name,
          detail: ORIGINS[template.origin],
        })),
      }
    case 'build-template':
      return builder()
    case 'summary': {
      if (!plan) return { kind: 'working', stage: 1, file: fileChip(file) }
      const { summary, input } = plan
      const duplicates = Object.values(summary.duplicates).reduce((sum, count) => sum + count, 0)
      const period = statementPeriod(plan)
      const template = input.template
      return {
        kind: 'before',
        changed: step.changed,
        details: [
          { label: 'File', value: input.fileName },
          {
            label: 'Template',
            value: plan.bank && plan.bank !== template.name ? `${template.name} (${plan.bank})` : template.name,
          },
          { label: 'Account', value: formatMaskedAccount(plan.account) ?? 'Not on the statement' },
          { label: 'Period', value: formatDateRange(period.start, period.end) },
        ],
        counts: { new: summary.inserts, alreadyInRose: duplicates - summary.toReview, toReview: summary.toReview },
      }
    }
    case 'review': {
      const marked = new Set(state.separate)
      return {
        kind: 'duplicates',
        changed: step.changed,
        pairs: state.reviewPairs.map((pair) => ({
          position: pair.position,
          statement: pair.statement,
          existing: pair.existing,
          different: marked.has(pair.position),
        })),
      }
    }
    case 'merchants':
      return {
        kind: 'merchants',
        merchants: state.merchants.map((item) => ({
          name: item.mergedInto ? item.importedName : item.name,
          transactionCount: item.transactionCount,
          total: item.total,
          categoryName: item.categoryName,
          suggestion: item.suggestions[0]?.name ?? null,
          mergedInto: item.mergedInto,
        })),
      }
    case 'done': {
      if (!report || !plan) return { kind: 'working', stage: 2, file: fileChip(file) }
      const period = statementPeriod(plan)
      return {
        kind: 'done',
        subtitle: `${plan.input.template.name} · ${formatDateRange(period.start, period.end)}`,
        added: report.inserted,
        alreadyInRose: report.rowCount - report.inserted,
        separated: report.separated,
        monthLabel: period.end ? period.end.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : null,
      }
    }
    case 'error':
      return {
        kind: 'failed',
        file: fileChip(file),
        message: step.message,
        canEditTemplate: !!step.templateId && !!state.sheetRows,
      }
  }
}

function builderIntro(purpose: StatementFlowPurpose, target: TemplateTarget): string {
  if (purpose === 'import') {
    return target.base
      ? 'Check the layout against this file and change what differs.'
      : "Rose doesn't know this statement's layout yet. Set it up once from this file, and Rose recognises the next statement from this bank."
  }
  return target.base
    ? 'Check the layout against this file and change what differs.'
    : 'Rose learns the layout from this file, and recognises statements like it from then on.'
}

/**
 * The statement import flow. Route param `template`: "new" to build a template from a file, or a template id to
 * edit it; without it, the screen imports a statement.
 */
export function ImportStatementScreen() {
  const { template: templateParam } = useLocalSearchParams<{ template?: string }>()
  const templateMode = templateParam ? { templateId: templateParam === 'new' ? null : templateParam } : undefined
  const mode: ImportMode = !templateMode ? 'import' : templateMode.templateId ? 'edit-template' : 'new-template'
  const queryClient = useQueryClient()
  const quickCategories = useEntryCategories().slice(0, 4)
  const allCategories = usePickerCategories()
  const state = useStatementImportStore()
  const { step, purpose } = state
  const back = importBackAction(step, purpose)

  // Nothing of an unfinished import outlives the screen: no bytes, no password, no plan
  useEffect(() => () => useStatementImportStore.getState().reset(), [])

  function goBack(action = back) {
    const store = useStatementImportStore.getState()
    if (action === 'leave') return router.back()
    if (action === 'start') return store.cancel()
    if (action === 'summary') return store.backToSummary()
    if (action === 'done') return store.finishMerchantReview()
  }

  // Android Back does what the on-screen Back does. Leaving is left to the navigator.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (back === 'leave') return false
      goBack(back)
      return true
    })
    return () => subscription.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goBack reads the store when called
  }, [back])

  function afterCommit(result: string) {
    if (result !== 'committed') return
    invalidateExpenseQueries(queryClient)
    queryClient.invalidateQueries({ queryKey: STATEMENT_IMPORTS_QUERY_KEY })
  }

  async function changeMerchant(action: Promise<void>) {
    await action
    invalidateExpenseQueries(queryClient)
  }

  function chooseAnother() {
    state.reset()
    state.pickFile({ template: templateMode })
  }

  async function saveTemplate(template: StatementTemplate) {
    const result = await state.saveTemplate(template)
    if (result === 'failed') return
    queryClient.invalidateQueries({ queryKey: STATEMENT_TEMPLATES_QUERY_KEY })
    if (result === 'saved') router.back()
  }

  const actions: ImportActions = {
    onBack: () => goBack(),
    onChooseFile: () => state.pickFile({ template: templateMode }),
    onBrowseAllFiles: () => state.pickFile({ anyType: true, template: templateMode }),
    onPastImports: () => router.push('/(shared)/statement-imports'),
    // Replace, not push: the templates screen opens this screen again to build a template
    onTemplates: () => router.replace('/(shared)/statement-templates'),
    onCancel: () => state.cancel(),
    onSubmitPassword: (password) => state.submitPassword(password),
    onStartAgain: () => state.reset(),
    onChooseAnother: chooseAnother,
    onChooseTemplate: (templateId) => state.chooseTemplate(templateId),
    onMakeTemplate: () => state.buildNewTemplate(),
    onContinue: async () => afterCommit(await state.continueFromSummary()),
    onSetDifferent: (position, different) => state.setSeparate(position, different),
    onConfirmDuplicates: async () => afterCommit(await state.commit()),
    onRenameMerchant: (index, name) => changeMerchant(state.rename(index, name)),
    onCategorizeMerchant: async (index, name) => {
      await changeMerchant(state.categorize(index, name))
      // The name may be a new category.
      queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
    },
    onMergeMerchant: (index) => {
      const into = state.merchants[index]?.suggestions[0]
      return into ? changeMerchant(state.merge(index, into)) : Promise.resolve()
    },
    onFinishMerchants: () => state.finishMerchantReview(),
    onDone: () => router.back(),
    onOpenMonth: () => {
      const end = state.plan ? statementPeriod(state.plan).end : null
      if (!end) return
      router.replace({
        pathname: '/(shared)/expenses',
        params: { year: String(end.getFullYear()), month: String(end.getMonth()) },
      })
    },
    onEditTemplate: () => state.editFailedTemplate(),
  }

  function builder(): ImportViewStep {
    const { sheetRows, templateTarget } = state
    if (step.kind !== 'build-template' || !sheetRows || !templateTarget) return { kind: 'builder', content: null }
    return {
      kind: 'builder',
      content: (
        <TemplateBuilder
          rows={sheetRows}
          base={templateTarget.base}
          startAt={step.startAt}
          intro={builderIntro(purpose, templateTarget)}
          saveLabel={templateMode ? 'Save template' : 'Save and import'}
          cancelLabel={templateMode ? 'Cancel' : 'Choose another file'}
          onSave={saveTemplate}
          onCancel={templateMode ? () => router.back() : chooseAnother}
        />
      ),
    }
  }

  return (
    <ImportStatementView
      step={viewStep(state, builder)}
      mode={mode}
      quickCategories={quickCategories}
      allCategories={allCategories}
      actions={actions}
    />
  )
}
