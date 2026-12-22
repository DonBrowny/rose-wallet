import { initTemplateBuilder, templateBuilderReducer } from '@/utils/statement-template-builder/template-builder-state'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { useReducer } from 'react'
import { ColumnsStep } from './columns-step'
import { HeaderRowStep } from './header-row-step'
import { SaveStep } from './save-step'

interface TemplateBuilderProps {
  /** The statement's first sheet. */
  rows: StatementCell[][]
  /** The template being edited, or null for a new one. */
  base: StatementTemplate | null
  /** Shown on the first step: why the user is here. */
  intro: string
  saveLabel: string
  cancelLabel: string
  onSave: (template: StatementTemplate) => Promise<void>
  onCancel: () => void
  /** columns opens the builder at the columns step, when the base template's header row is in the file. */
  startAt?: 'header' | 'columns'
}

/**
 * Build a statement template from a real file, without typing header labels: pick the
 * header row, say what each column holds, check what the template reads, then save.
 */
export function TemplateBuilder({
  rows,
  base,
  intro,
  saveLabel,
  cancelLabel,
  onSave,
  onCancel,
  startAt,
}: TemplateBuilderProps) {
  const [state, dispatch] = useReducer(templateBuilderReducer, null, () => initTemplateBuilder(rows, base, startAt))

  switch (state.step) {
    case 'header':
      return (
        <HeaderRowStep
          state={state}
          dispatch={dispatch}
          intro={intro}
          cancelLabel={cancelLabel}
          onCancel={onCancel}
        />
      )
    case 'columns':
      return (
        <ColumnsStep
          state={state}
          dispatch={dispatch}
        />
      )
    case 'save':
      return (
        <SaveStep
          state={state}
          dispatch={dispatch}
          saveLabel={saveLabel}
          onSave={onSave}
        />
      )
  }
}
