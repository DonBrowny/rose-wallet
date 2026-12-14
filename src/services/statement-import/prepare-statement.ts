import { detectTemplate, type ClosestTemplate, type TemplateMatch } from '@/utils/statement/detect-template'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type { StatementCell, StatementParseError, StatementTemplate, StatementWarning } from '@/utils/statement/types'
import { readStatementSheet } from '@/utils/statement-file/read-statement-sheet'
import type { StatementCrypto, StatementFileError } from '@/utils/statement-file/types'
import type { StatementImportInput } from './import-statement'

export interface PrepareStatementArgs {
  bytes: Uint8Array
  fileName: string
  crypto: StatementCrypto
  /** User templates first, then defaults (loadStatementTemplates). */
  templates: readonly StatementTemplate[]
  /** Only used when the file is password-protected. Never kept. */
  password?: string
  /** The template to use instead of detecting one: the user's pick among several matches. */
  templateId?: string
}

export type PrepareStatementResult =
  | {
      status: 'ready'
      input: StatementImportInput
      template: StatementTemplate
      headerRowIndex: number
      warnings: StatementWarning[]
    }
  /** password-required, wrong-password, unsupported-encryption or unreadable. */
  | { status: 'file-error'; error: StatementFileError }
  /** Several templates match the header: the user picks one and prepares again with `templateId`. */
  | { status: 'several-templates'; matches: TemplateMatch[] }
  /** No template matches. `rows` is the first sheet, for building a template from it. */
  | { status: 'no-template'; closest: ClosestTemplate | null; rows: StatementCell[][] }
  /** `templateId` names no template. */
  | { status: 'unknown-template'; templateId: string }
  | { status: 'parse-error'; template: StatementTemplate; error: StatementParseError }

/**
 * Turn the bytes of a statement file into rows ready to plan: read the sheet (decrypting
 * it with the password when needed), pick the template and parse the rows. Shared by the
 * app's import flow and the local command; nothing is kept.
 */
export async function prepareStatement(args: PrepareStatementArgs): Promise<PrepareStatementResult> {
  const { bytes, crypto, password } = args
  const first = await readStatementSheet(bytes, { crypto, password })
  if (!first.ok) return { status: 'file-error', error: first.error }

  let template: StatementTemplate
  if (args.templateId !== undefined) {
    const chosen = args.templates.find((candidate) => candidate.id === args.templateId)
    if (!chosen) return { status: 'unknown-template', templateId: args.templateId }
    template = chosen
  } else {
    const detection = detectTemplate(first.rows, [...args.templates])
    if (detection.kind === 'several') return { status: 'several-templates', matches: detection.matches }
    if (detection.kind === 'none') return { status: 'no-template', closest: detection.closest, rows: first.rows }
    template = detection.match.template
  }

  let rows = first.rows
  if (template.sheet) {
    const sheet = await readStatementSheet(bytes, { crypto, password, sheet: template.sheet })
    if (!sheet.ok) return { status: 'file-error', error: sheet.error }
    rows = sheet.rows
  }

  const parsed = parseStatementRows(rows, template)
  if (!parsed.ok) return { status: 'parse-error', template, error: parsed.error }

  return {
    status: 'ready',
    input: { template, fileName: args.fileName, rows: parsed.rows, meta: parsed.meta },
    template,
    headerRowIndex: parsed.headerRowIndex,
    warnings: parsed.warnings,
  }
}
