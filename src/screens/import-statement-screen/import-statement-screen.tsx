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
import {
  dryRunTemplate,
  savableTemplate,
  type TemplateDryRun,
} from '@/utils/statement-template-builder/dry-run-template'
import {
  columnsStepModel,
  headerStepModel,
  saveStepModel,
} from '@/utils/statement-template-builder/template-builder-model'
import type { TemplateBuilderState } from '@/utils/statement-template-builder/template-builder-state'
import { statementFileKind } from '@/utils/statement-file/statement-file-kind'
import type { StatementCell } from '@/utils/statement/types'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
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

function builderIntro(purpose: StatementFlowPurpose, target: TemplateTarget | null): string {
  if (target?.base)
    return 'Check the layout against this file and change what differs. Tap the row with the column names.'
  return purpose === 'import'
    ? 'Rose doesn’t know this bank’s layout yet. Set it up once from this file, and Rose reads the next statement from this bank by itself. Tap the row with the column names.'
    : 'Rose learns the layout from this file, and reads statements like it by itself from then on. Tap the row with the column names.'
}

/** What the template reads, on the preview step. Typing the name or bank does not read the file again. */
function useDryRun(builder: TemplateBuilderState | null): TemplateDryRun | null {
  const toRun = builder?.step === 'save' ? builder : null
  return useMemo(
    () => (toRun ? dryRunTemplate({ ...toRun, name: '', bank: '' }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the name and bank are left out on purpose
    [
      toRun?.rows,
      toRun?.base,
      toRun?.headerRowIndex,
      toRun?.roles,
      toRun?.chosenDateFormat,
      toRun?.crMarker,
      toRun?.drMarker,
    ]
  )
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
  const { step, purpose, builder } = state
  const [saving, setSaving] = useState(false)
  // While the builder saves, Back waits: the save would move the flow on from wherever Back went. Checking for
  // duplicates, which the save starts, still goes back to Start.
  const back = saving && step.kind === 'build-template' ? 'ignore' : importBackAction(step, purpose, builder?.step)
  const dryRun = useDryRun(builder)

  // Nothing of an unfinished import outlives the screen: no bytes, no password, no plan
  useEffect(() => () => useStatementImportStore.getState().reset(), [])

  function goBack(action = back) {
    const store = useStatementImportStore.getState()
    if (action === 'leave') return router.back()
    if (action === 'start') return store.cancel()
    if (action === 'summary') return store.backToSummary()
    if (action === 'done') return store.finishMerchantReview()
    if (action === 'builder-header') return store.updateBuilder({ type: 'go-to', step: 'header' })
    if (action === 'builder-columns') return store.updateBuilder({ type: 'go-to', step: 'columns' })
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

  async function saveTemplate() {
    const template = builder && dryRun ? savableTemplate(builder, dryRun) : null
    if (!template || saving) return
    setSaving(true)
    try {
      const result = await state.saveTemplate(template)
      if (result === 'failed') return
      queryClient.invalidateQueries({ queryKey: STATEMENT_TEMPLATES_QUERY_KEY })
      if (result === 'saved') router.back()
    } finally {
      setSaving(false)
    }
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

  function builderStep(): ImportViewStep {
    if (!builder) return { kind: 'working', stage: 0, file: fileChip(state.file) }
    const update = state.updateBuilder
    return {
      kind: 'builder',
      builder: {
        step:
          builder.step === 'header'
            ? { kind: 'header', model: headerStepModel(builder) }
            : builder.step === 'columns' || !dryRun
              ? { kind: 'columns', model: columnsStepModel(builder) }
              : { kind: 'save', model: saveStepModel(builder, dryRun) },
        intro: builderIntro(purpose, state.templateTarget),
        leaveLabel: templateMode ? 'Cancel' : 'Choose another file',
        saveLabel: templateMode ? 'Save' : 'Save and import',
        saving,
        actions: {
          onSelectRow: (rowIndex) => update({ type: 'choose-header-row', rowIndex }),
          onNext: () => update({ type: 'go-to', step: builder.step === 'header' ? 'columns' : 'save' }),
          onBack: () => goBack(),
          onLeave: templateMode ? () => router.back() : chooseAnother,
          onAssignRole: (columnIndex, role) => update({ type: 'assign-role', columnIndex, role }),
          onChooseDateFormat: (format) => update({ type: 'choose-date-format', format }),
          onEditField: (field, value) => update({ type: 'edit', field, value }),
          onSave: saveTemplate,
        },
      },
    }
  }

  return (
    <ImportStatementView
      step={viewStep(state, builderStep)}
      mode={mode}
      quickCategories={quickCategories}
      allCategories={allCategories}
      actions={actions}
    />
  )
}
