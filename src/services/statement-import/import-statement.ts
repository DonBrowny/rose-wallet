import { TRANSACTION_SOURCE } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { getMerchantAliases } from '@/services/database/merchant-aliases-repository'
import { getMerchants } from '@/services/database/merchants-repository'
import {
  createStatementImport,
  deleteStatementImport,
  updateStatementImportCounts,
} from '@/services/database/statement-imports-repository'
import {
  commitIngest,
  planIngest,
  type CommitOptions,
  type IngestOptions,
  type IngestPlan,
  type IngestRow,
  type IngestRowResult,
  type PlannedRow,
  type PlanOptions,
} from '@/services/transaction-ingest/ingest-transactions'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { merchantKeyFromName } from '@/utils/merchant/merchant-key-from-name'
import { suggestMerchants, type AliasCandidate, type MerchantSuggestion } from '@/utils/merchant/suggest-merchants'
import type { ParsedStatementRow, StatementTemplate } from '@/utils/statement/types'
import type { DuplicateConfidence } from '@/utils/transaction-identity/reconcile-transactions'

export interface StatementImportInput {
  template: Pick<StatementTemplate, 'id' | 'name' | 'bank'>
  fileName: string
  rows: readonly ParsedStatementRow[]
  /** Meta read above the header; `accountNumber` holds the account's last 4 digits. */
  meta?: Readonly<Record<string, string>>
}

export type StatementPlanRow = PlannedRow & {
  /** The row's index in the sheet, as the parser reported it. */
  rowIndex: number
}

export interface StatementImportPlanSummary {
  rowCount: number
  /** Rows that would be inserted. */
  inserts: number
  duplicates: Record<DuplicateConfidence, number>
  /** `weak` matches the user is asked about. Counted in `duplicates` too. */
  toReview: number
  /** Rows carrying at least one warning. */
  warnings: number
  /** Merchant keys with no merchant yet, among the rows to insert. */
  newMerchants: number
}

/** What importing a statement would do, worked out without writing anything. */
export interface StatementImportPlan {
  input: StatementImportInput
  account: string | null
  bank: string | null
  summary: StatementImportPlanSummary
  /** One per statement row, in the same order. Answers refer to positions in this list. */
  rows: StatementPlanRow[]
  ingest: IngestPlan
}

export interface StatementImportAnswers {
  /** Positions in `plan.rows` of reviewed matches the user marked as a different transaction. */
  separate?: readonly number[]
}

export type StatementImportRowResult = IngestRowResult & {
  /** The row's index in the sheet, as the parser reported it. */
  rowIndex: number
}

/** A merchant this import spent money at that has no category yet. Credits are left out. */
export interface UncategorizedMerchant {
  merchantId: number
  name: string
  /** Debit rows this import inserted for the merchant, and their summed amount. */
  transactionCount: number
  total: number
}

export interface MerchantMergeSuggestion {
  /** A merchant this import created. */
  merchantId: number
  name: string
  aliasKey: string
  suggestions: (MerchantSuggestion & { name: string })[]
}

export interface StatementImportReport {
  importId: number
  rowCount: number
  inserted: number
  duplicates: Record<DuplicateConfidence, number>
  /** Reviewed matches the user marked as different, inserted. Counted in `inserted` too. */
  separated: number
  /** Rows carrying at least one warning. */
  warnings: number
  rows: StatementImportRowResult[]
  uncategorizedMerchants: UncategorizedMerchant[]
  mergeSuggestions: MerchantMergeSuggestion[]
}

export type StatementImportCommitResult =
  | { status: 'committed'; report: StatementImportReport }
  /** The ledger changed since the plan for these rows (positions); nothing was written. Plan again. */
  | { status: 'stale'; changedRows: number[] }

/**
 * Work out what importing parsed statement rows would do, without writing anything.
 * Calendar dates become local noon; credits are credit rows.
 */
export async function planStatementImport(
  db: AppDb,
  input: StatementImportInput,
  options: PlanOptions = {}
): Promise<StatementImportPlan> {
  const account = input.meta?.accountNumber?.trim() || null
  const bank = input.template.bank || null
  const rows = input.rows.map(
    (row): IngestRow => ({
      amount: row.amount,
      type: row.type,
      occurredAt: localDateFromCalendarDate(row.date),
      narration: row.narration,
      ref: row.ref,
      account,
      bank,
    })
  )

  const ingest = await planIngest(db, { source: TRANSACTION_SOURCE.Statement, rows }, options)
  return {
    input,
    account,
    bank,
    summary: summarizePlan(ingest.rows),
    rows: ingest.rows.map((row, index) => ({ ...row, rowIndex: input.rows[index].rowIndex })),
    ingest,
  }
}

/**
 * Write a statement import plan with the user's answers: record the import, write its
 * rows through the shared write path, and report what happened. When the ledger changed
 * since the plan, nothing is kept and the changed rows are returned: plan again.
 */
export async function commitStatementImport(
  db: AppDb,
  plan: StatementImportPlan,
  answers: StatementImportAnswers,
  options: CommitOptions
): Promise<StatementImportCommitResult> {
  const { input } = plan
  const dates = input.rows.map((row) => row.date).sort()

  const record = await createStatementImport(db, {
    templateId: input.template.id,
    templateName: input.template.name,
    bank: plan.bank,
    account: plan.account,
    fileName: input.fileName,
    periodStart: dates.length > 0 ? localDateFromCalendarDate(dates[0]) : null,
    periodEnd: dates.length > 0 ? localDateFromCalendarDate(dates[dates.length - 1]) : null,
    rowCount: input.rows.length,
  })

  let committed
  try {
    committed = await commitIngest(db, plan.ingest, { sourceId: record.id, separate: answers.separate }, options)
  } catch (error) {
    await deleteStatementImport(db, record.id)
    throw error
  }
  if (committed.status === 'stale') {
    await deleteStatementImport(db, record.id)
    return committed
  }

  const results = committed.rows
  const inserted = results.filter((result) => result.kind === 'insert').length
  await updateStatementImportCounts(db, record.id, {
    insertedCount: inserted,
    duplicateCount: results.length - inserted,
  })

  const duplicates: Record<DuplicateConfidence, number> = { ref: 0, strong: 0, weak: 0, possible: 0 }
  for (const result of results) {
    if (result.kind === 'duplicate') duplicates[result.confidence]++
  }

  const merchantNames = new Map((await getMerchants(db)).map((merchant) => [merchant.id, merchant.name]))
  return {
    status: 'committed',
    report: {
      importId: record.id,
      rowCount: input.rows.length,
      inserted,
      duplicates,
      separated: results.filter((result) => result.kind === 'insert' && result.separatedFrom !== undefined).length,
      warnings: results.filter((result) => result.warnings.length > 0).length,
      rows: results.map((result, index) => ({ ...result, rowIndex: input.rows[index].rowIndex })),
      uncategorizedMerchants: uncategorizedMerchants(input.rows, results, merchantNames),
      mergeSuggestions: await mergeSuggestions(db, committed.createdMerchantIds, merchantNames),
    },
  }
}

/**
 * Plan and commit in one go, linking every match (no review). Throws when the ledger
 * changes between the two steps.
 */
export async function importStatement(
  db: AppDb,
  input: StatementImportInput,
  options: IngestOptions
): Promise<StatementImportReport> {
  const plan = await planStatementImport(db, input, options)
  const result = await commitStatementImport(db, plan, {}, options)
  if (result.status === 'stale') throw new Error('importStatement: transactions changed while importing; try again')
  return result.report
}

function summarizePlan(rows: readonly PlannedRow[]): StatementImportPlanSummary {
  const duplicates: Record<DuplicateConfidence, number> = { ref: 0, strong: 0, weak: 0, possible: 0 }
  const newMerchantKeys = new Set<string>()
  let inserts = 0
  let toReview = 0
  for (const row of rows) {
    if (row.kind === 'insert') {
      inserts++
      if (row.merchantKey && row.merchantId === null) newMerchantKeys.add(row.merchantKey)
      continue
    }
    duplicates[row.confidence]++
    if (row.needsReview) toReview++
  }
  return {
    rowCount: rows.length,
    inserts,
    duplicates,
    toReview,
    warnings: rows.filter((row) => row.warnings.length > 0).length,
    newMerchants: newMerchantKeys.size,
  }
}

function uncategorizedMerchants(
  rows: readonly ParsedStatementRow[],
  results: IngestRowResult[],
  merchantNames: Map<number, string>
): UncategorizedMerchant[] {
  const byMerchant = new Map<number, UncategorizedMerchant>()
  results.forEach((result, index) => {
    if (result.kind !== 'insert' || result.merchantId === null || result.categoryId !== null) return
    // Income (salary, refunds, transfers in) is not reviewed: categories are for spending
    if (rows[index].type !== 'debit') return

    const entry = byMerchant.get(result.merchantId) ?? {
      merchantId: result.merchantId,
      name: merchantNames.get(result.merchantId) ?? '',
      transactionCount: 0,
      total: 0,
    }
    entry.transactionCount++
    entry.total = roundToPaise(entry.total + rows[index].amount)
    byMerchant.set(result.merchantId, entry)
  })
  return [...byMerchant.values()].sort((a, b) => b.total - a.total || a.merchantId - b.merchantId)
}

/**
 * Existing merchants each new merchant probably is. Candidates are every other
 * merchant's aliases plus the key of its name, since merchants made before aliases
 * existed have none.
 */
async function mergeSuggestions(
  db: AppDb,
  createdMerchantIds: number[],
  merchantNames: Map<number, string>
): Promise<MerchantMergeSuggestion[]> {
  if (createdMerchantIds.length === 0) return []

  const aliases = await getMerchantAliases(db)
  const candidates: AliasCandidate[] = aliases.map(({ aliasKey, merchantId }) => ({ aliasKey, merchantId }))
  for (const [merchantId, name] of merchantNames) {
    const nameKey = merchantKeyFromName(name)
    if (nameKey) candidates.push({ aliasKey: nameKey, merchantId })
  }

  const result: MerchantMergeSuggestion[] = []
  for (const merchantId of createdMerchantIds) {
    const aliasKey = aliases.find((alias) => alias.merchantId === merchantId)?.aliasKey
    if (!aliasKey) continue

    const others = candidates.filter((candidate) => candidate.merchantId !== merchantId)
    const suggestions = suggestMerchants(aliasKey, others).map((suggestion) => ({
      ...suggestion,
      name: merchantNames.get(suggestion.merchantId) ?? '',
    }))
    if (suggestions.length > 0) {
      result.push({ merchantId, name: merchantNames.get(merchantId) ?? '', aliasKey, suggestions })
    }
  }
  return result
}

function roundToPaise(value: number): number {
  return Math.round(value * 100) / 100
}
