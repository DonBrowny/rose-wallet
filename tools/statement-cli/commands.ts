// Commands of the local statement-import tool (ticket #57). Node only and development
// only: never import this from app code. Each command takes the DB handle and an output
// function, and returns the process exit code.
import { merchants, statementImports, statementTemplates, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { getOrCreateCategoryIdByName } from '@/services/database/category-names-repository'
import { mergeMerchants } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { getUncategorizedMerchants } from '@/services/database/merchants-repository'
import {
  commitStatementImport,
  planStatementImport,
  type StatementImportInput,
  type StatementImportPlan,
  type StatementImportReport,
} from '@/services/statement-import/import-statement'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { defaultTemplates } from '@/utils/statement/default-templates'
import { detectTemplate } from '@/utils/statement/detect-template'
import { findHeaderRowCandidates } from '@/utils/statement/find-header-row-candidates'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { nodeStatementCrypto } from '@/utils/statement-file/node-statement-crypto'
import { readStatementSheet } from '@/utils/statement-file/read-statement-sheet'
import { desc, eq, inArray } from 'drizzle-orm'
import * as fs from 'fs'
import * as path from 'path'
import { calendarDate, maskAccount, money, table, truncate } from './format'

export const EXIT = { ok: 0, failed: 1, usage: 2 } as const

export interface CliIo {
  out(line?: string): void
  /** Asks for the password when the file needs one and none was given; undefined when it cannot ask. */
  askPassword?(): Promise<string | undefined>
}

export interface ImportArgs {
  file: string
  password?: string
  dryRun?: boolean
  /** Sheet row numbers (1-based, as a spreadsheet shows them) of reviewed matches to insert instead of link. */
  separate?: number[]
  /** Template id, when detection finds several or the wrong one. */
  templateId?: string
}

const SHOWN_MERCHANTS = 20
const NARRATION_WIDTH = 48

export async function runImport(db: AppDb, args: ImportArgs, io: CliIo): Promise<number> {
  const input = await loadStatement(db, args, io)
  if (!input) return EXIT.failed

  const plan = await planStatementImport(db, input)
  await printPlan(db, plan, io)

  const separate = separatePositions(plan, args.separate ?? [], io)
  if (!separate) return EXIT.usage

  if (args.dryRun) {
    io.out()
    io.out('Dry run: nothing was written.')
    return EXIT.ok
  }

  const result = await commitStatementImport(db, plan, { separate }, { encryptNarration: (plain) => plain })
  if (result.status === 'stale') {
    const sheetRows = result.changedRows.map((position) => plan.rows[position].rowIndex + 1)
    io.out()
    io.out(`Transactions changed while importing (rows ${sheetRows.join(', ')}). Nothing was written; run it again.`)
    return EXIT.failed
  }
  printReport(result.report, io)
  return EXIT.ok
}

export async function runUndo(db: AppDb, importId: number, io: CliIo): Promise<number> {
  const removed = await undoStatementImport(db, importId)
  io.out(`Undid import #${importId}: removed ${removed} transactions.`)
  return EXIT.ok
}

export async function runImports(db: AppDb, io: CliIo): Promise<number> {
  const rows = await db.select().from(statementImports).orderBy(desc(statementImports.id))
  if (rows.length === 0) {
    io.out('No imports yet.')
    return EXIT.ok
  }
  table(
    [
      ['id', 'imported', 'file', 'template', 'period', 'rows', 'inserted', 'duplicates'],
      ...rows.map((row) => [
        `#${row.id}`,
        calendarDate(row.importedAt),
        row.fileName,
        row.templateId,
        `${calendarDate(row.periodStart)} .. ${calendarDate(row.periodEnd)}`,
        String(row.rowCount),
        String(row.insertedCount),
        String(row.duplicateCount),
      ]),
    ],
    ''
  ).forEach((line) => io.out(line))
  return EXIT.ok
}

export async function runMerchants(db: AppDb, io: CliIo): Promise<number> {
  const uncategorized = await getUncategorizedMerchants(db)
  if (uncategorized.length === 0) {
    io.out('Every merchant with transactions has a category.')
    return EXIT.ok
  }
  io.out(`Merchants without a category (${uncategorized.length}):`)
  table([
    ['id', 'name', 'rows', 'total'],
    ...uncategorized.map((m) => [`#${m.merchantId}`, m.name, String(m.transactionCount), money(m.total)]),
  ]).forEach((line) => io.out(line))
  return EXIT.ok
}

export interface MerchantArgs {
  merchantId: number
  category?: string
  mergeInto?: number
}

export async function runMerchant(db: AppDb, args: MerchantArgs, io: CliIo): Promise<number> {
  if (!args.category && args.mergeInto === undefined) {
    io.out('Give --category <name>, --merge-into <id>, or both.')
    return EXIT.usage
  }
  const names = await merchantNames(db, [args.merchantId, ...(args.mergeInto === undefined ? [] : [args.mergeInto])])
  for (const id of [args.merchantId, args.mergeInto]) {
    if (id !== undefined && !names.has(id)) {
      io.out(`Merchant #${id} does not exist.`)
      return EXIT.failed
    }
  }

  let target = args.merchantId
  if (args.mergeInto !== undefined) {
    await mergeMerchants(db, args.mergeInto, args.merchantId)
    io.out(
      `Merged #${args.merchantId} ${names.get(args.merchantId)} into #${args.mergeInto} ${names.get(args.mergeInto)}.`
    )
    target = args.mergeInto
  }
  if (args.category) {
    const categoryId = await getOrCreateCategoryIdByName(db, args.category)
    const categorized = await setMerchantCategory(db, target, categoryId)
    io.out(`#${target} ${names.get(target)} is now "${args.category.trim()}": ${categorized} transactions categorized.`)
  }
  return EXIT.ok
}

export interface LoadStatementOptions {
  /** Print the account's last digits; otherwise only whether one was read. */
  showAccount?: boolean
}

/**
 * Read a statement file, pick its template and parse it, printing what was found; null
 * (after saying why) when any step fails.
 */
export async function loadStatement(
  db: AppDb,
  args: Pick<ImportArgs, 'file' | 'password' | 'templateId'>,
  io: CliIo,
  options: LoadStatementOptions = { showAccount: true }
): Promise<StatementImportInput | null> {
  const bytes = new Uint8Array(fs.readFileSync(args.file))
  const sheet = await readSheet(bytes, args.password, io, 0)
  if (!sheet) return null

  const templates = [...(await loadUserTemplates(db)), ...defaultTemplates]
  const template = pickTemplate(sheet, templates, args.templateId, io)
  if (!template) return null

  const rows = template.sheet ? await readSheet(bytes, args.password, io, template.sheet) : sheet
  if (!rows) return null
  const parsed = parseStatementRows(rows, template)
  if (!parsed.ok) {
    io.out(`Could not parse with ${template.id}: ${parsed.error.code}`)
    if (parsed.error.code === 'invalid-template') parsed.error.problems.forEach((problem) => io.out(`  ${problem}`))
    return null
  }

  const dates = parsed.rows.map((row) => row.date).sort()
  const account = parsed.meta.accountNumber
  io.out(`File:      ${path.basename(args.file)}`)
  io.out(`Template:  ${template.id} (${template.name}), header on row ${parsed.headerRowIndex + 1}`)
  io.out(`Period:    ${dates[0] ?? '-'} .. ${dates[dates.length - 1] ?? '-'}`)
  io.out(`Account:   ${options.showAccount ? maskAccount(account) : account ? '(read)' : '(none)'}`)
  io.out(`Parsed:    ${parsed.rows.length} rows`)
  for (const warning of parsed.warnings) io.out(`  parse warning, row ${warning.rowIndex + 1}: ${warning.message}`)

  return { template, fileName: path.basename(args.file), rows: parsed.rows, meta: parsed.meta }
}

async function readSheet(
  bytes: Uint8Array,
  givenPassword: string | undefined,
  io: CliIo,
  sheet: number
): Promise<StatementCell[][] | null> {
  let password = givenPassword
  let result = await readStatementSheet(bytes, { crypto: nodeStatementCrypto, password, sheet })
  if (!result.ok && result.error.code === 'password-required' && io.askPassword) {
    password = await io.askPassword()
    if (password) result = await readStatementSheet(bytes, { crypto: nodeStatementCrypto, password, sheet })
  }
  if (result.ok) return result.rows

  const hints: Record<string, string> = {
    'password-required':
      'The file is password-protected: give --password-file <path>, or run it in a terminal to be asked.',
    'wrong-password': 'The password is not correct.',
    'unsupported-encryption': 'This kind of password protection is not supported: remove the password and try again.',
    unreadable: `The file could not be read: ${result.error.message}`,
  }
  io.out(hints[result.error.code])
  return null
}

function pickTemplate(
  rows: StatementCell[][],
  templates: StatementTemplate[],
  templateId: string | undefined,
  io: CliIo
): StatementTemplate | null {
  if (templateId) {
    const chosen = templates.find((template) => template.id === templateId)
    if (!chosen) io.out(`No template "${templateId}". Templates: ${templates.map((t) => t.id).join(', ')}`)
    return chosen ?? null
  }

  const detection = detectTemplate(rows, templates)
  if (detection.kind === 'match') return detection.match.template
  if (detection.kind === 'several') {
    io.out('Several templates match this file. Pick one with --template <id>:')
    detection.matches.forEach((m) =>
      io.out(`  ${m.template.id} (${m.template.name}), header on row ${m.headerRowIndex + 1}`)
    )
    return null
  }

  io.out('No template matches this file.')
  if (detection.closest) {
    const { template, candidate } = detection.closest
    io.out(`Closest template: ${template.id} (${template.name}), ${candidate.matched} of ${candidate.total} headers`)
    io.out(`  on row ${candidate.rowIndex + 1}: ${candidate.cells.join(' | ')}`)
  }
  const candidates = findHeaderRowCandidates(rows)
  if (candidates.length > 0) {
    io.out('Rows that look like a header:')
    for (const candidate of candidates) {
      io.out(
        `  row ${candidate.rowIndex + 1} (${candidate.dataRowCount} data rows): ${candidate.cells.filter(Boolean).join(' | ')}`
      )
    }
  }
  return null
}

async function loadUserTemplates(db: AppDb): Promise<StatementTemplate[]> {
  const rows = await db.select().from(statementTemplates)
  return rows.flatMap((row) => {
    try {
      const definition = JSON.parse(row.definition) as StatementTemplate
      return [{ ...definition, id: String(row.id), name: row.name, bank: row.bank ?? definition.bank }]
    } catch {
      return []
    }
  })
}

async function printPlan(db: AppDb, plan: StatementImportPlan, io: CliIo): Promise<void> {
  const { summary } = plan
  const { ref, strong, weak, possible } = summary.duplicates
  io.out(
    `Plan:      ${summary.inserts} new, already in the ledger ${ref + strong + weak + possible} ` +
      `(ref ${ref}, strong ${strong}, weak ${weak}, possible ${possible}), ` +
      `${summary.toReview} to review, ${summary.warnings} with warnings, ${summary.newMerchants} new merchants`
  )

  const weakRows = plan.rows.flatMap((row, position) =>
    row.kind === 'duplicate' && (row.confidence === 'weak' || row.confidence === 'possible') ? [{ row, position }] : []
  )
  const warningRows = plan.rows.filter((row) => row.warnings.length > 0)
  const existingIds = [
    ...weakRows.map(({ row }) => row.existingId),
    ...warningRows.flatMap((row) => row.warnings.map((warning) => warning.existingId)),
  ]
  const existing = await existingSummaries(db, existingIds)
  const incoming = plan.input.rows

  if (weakRows.length > 0) {
    io.out()
    io.out(
      'Possible duplicates (weak, or possible: 2-3 days apart). [review] ones are linked unless you pass --separate <row,...>:'
    )
    table(
      weakRows.map(({ row, position }) => {
        const statementRow = incoming[position]
        return [
          `row ${statementRow.rowIndex + 1}`,
          statementRow.date,
          statementRow.type,
          money(statementRow.amount),
          truncate(statementRow.narration, NARRATION_WIDTH),
          '=',
          existing.get(row.existingId) ?? `#${row.existingId}`,
          row.kind === 'duplicate' ? row.confidence : '',
          row.kind === 'duplicate' && row.needsReview ? '[review]' : '',
        ]
      })
    ).forEach((line) => io.out(line))
  }

  if (warningRows.length > 0) {
    io.out()
    io.out('Warnings:')
    plan.rows.forEach((row, position) => {
      for (const warning of row.warnings) {
        const statementRow = incoming[position]
        io.out(
          `  row ${statementRow.rowIndex + 1} ${statementRow.date} ${money(statementRow.amount)}: ${warning.kind} with ${existing.get(warning.existingId) ?? `#${warning.existingId}`}`
        )
      }
    })
  }
}

function printReport(report: StatementImportReport, io: CliIo): void {
  const { ref, strong, weak, possible } = report.duplicates
  io.out()
  io.out(
    `Imported as #${report.importId}: ${report.inserted} inserted${report.separated ? ` (${report.separated} kept separate)` : ''}, ` +
      `${ref + strong + weak + possible} already in the ledger (ref ${ref}, strong ${strong}, weak ${weak}, possible ${possible}), ` +
      `${report.warnings} with warnings.`
  )

  const uncategorized = report.uncategorizedMerchants
  if (uncategorized.length > 0) {
    io.out()
    io.out(`Merchants needing a category (${uncategorized.length}), from this import:`)
    table([
      ['id', 'name', 'rows', 'total'],
      ...uncategorized
        .slice(0, SHOWN_MERCHANTS)
        .map((m) => [`#${m.merchantId}`, m.name, String(m.transactionCount), money(m.total)]),
    ]).forEach((line) => io.out(line))
    if (uncategorized.length > SHOWN_MERCHANTS) {
      io.out(`  … and ${uncategorized.length - SHOWN_MERCHANTS} more: pnpm statement merchants`)
    }
  }

  if (report.mergeSuggestions.length > 0) {
    io.out()
    io.out('New merchants that may be existing ones:')
    for (const suggestion of report.mergeSuggestions) {
      const others = suggestion.suggestions.map((s) => `#${s.merchantId} ${s.name} (${s.reason} ${s.score.toFixed(2)})`)
      io.out(`  #${suggestion.merchantId} ${suggestion.name} → ${others.join(', ')}`)
    }
  }

  if (uncategorized.length > 0 || report.mergeSuggestions.length > 0) {
    io.out()
    io.out('Next: pnpm statement merchant <id> --category <name> [--merge-into <id>]')
  }
}

/** Sheet row numbers to positions in the plan; null (after saying why) when one is not a row to review. */
function separatePositions(plan: StatementImportPlan, sheetRows: number[], io: CliIo): number[] | null {
  const positions: number[] = []
  for (const sheetRow of sheetRows) {
    const position = plan.rows.findIndex((row) => row.rowIndex === sheetRow - 1)
    const row = plan.rows[position]
    if (!row || row.kind !== 'duplicate' || !row.needsReview) {
      io.out(`--separate: row ${sheetRow} is not a possible duplicate marked [review].`)
      return null
    }
    positions.push(position)
  }
  return positions
}

/** "#12 sms 2026-03-05 City Books" for each existing transaction id. */
async function existingSummaries(db: AppDb, ids: number[]): Promise<Map<number, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await db
    .select({
      id: transactions.id,
      source: transactions.source,
      occurredAt: transactions.occurredAt,
      merchant: merchants.name,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .where(inArray(transactions.id, unique))
  return new Map(
    rows.map((row) => [
      row.id,
      `#${row.id} ${row.source} ${calendarDate(row.occurredAt)} ${row.merchant ?? '(no merchant)'}`,
    ])
  )
}

async function merchantNames(db: AppDb, ids: number[]): Promise<Map<number, string>> {
  const rows = await db.select().from(merchants).where(inArray(merchants.id, ids))
  return new Map(rows.map((row) => [row.id, row.name]))
}
