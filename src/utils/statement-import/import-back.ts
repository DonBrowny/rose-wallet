import type { StatementFlowPurpose, StatementImportStep } from '@/hooks/use-statement-import-store'
import type { TemplateBuilderStep } from '@/utils/statement-template-builder/template-builder-state'

/**
 * What Back does on a step of the import flow (DESIGN_SPEC §6.2). Android Back does the same.
 * - leave: out of the screen, to where the flow started
 * - start: back to Start; anything running stops and nothing is added
 * - summary: from Already in Rose? to Before importing, answers kept
 * - done: from New merchants to Statement imported, as Done does
 * - ignore: while importing, which takes seconds
 * - builder-header, builder-columns: from a later template builder step to the one before it, marks kept
 */
export type ImportBackAction = 'leave' | 'start' | 'summary' | 'done' | 'ignore' | 'builder-header' | 'builder-columns'

export function importBackAction(
  step: StatementImportStep,
  purpose: StatementFlowPurpose,
  builderStep: TemplateBuilderStep = 'header'
): ImportBackAction {
  switch (step.kind) {
    case 'pick':
    case 'done':
      return 'leave'
    case 'importing':
      return 'ignore'
    case 'review':
      return 'summary'
    case 'merchants':
      return 'done'
    // The header row step goes back to Start; building or editing a template from Statement templates, back there
    case 'build-template':
      if (builderStep === 'save') return 'builder-columns'
      if (builderStep === 'columns') return 'builder-header'
      return purpose === 'template' ? 'leave' : 'start'
    default:
      return 'start'
  }
}
