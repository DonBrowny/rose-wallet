import type { StatementFlowPurpose, StatementImportStep } from '@/hooks/use-statement-import-store'

/**
 * What Back does on a step of the import flow (DESIGN_SPEC §6.2). Android Back does the same.
 * - leave: out of the screen, to where the flow started
 * - start: back to Start; anything running stops and nothing is added
 * - summary: from Already in Rose? to Before importing, answers kept
 * - done: from New merchants to Statement imported, as Done does
 * - ignore: while importing, which takes seconds
 */
export type ImportBackAction = 'leave' | 'start' | 'summary' | 'done' | 'ignore'

export function importBackAction(step: StatementImportStep, purpose: StatementFlowPurpose): ImportBackAction {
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
    // Building or editing a template from Statement templates goes back there
    case 'build-template':
      return purpose === 'template' ? 'leave' : 'start'
    default:
      return 'start'
  }
}
