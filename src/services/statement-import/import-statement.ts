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
  ingestTransactions,
  type IngestOptions,
  type IngestRow,
  type IngestRowResult,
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

export type StatementImportRowResult = IngestRowResult & {
  /** The row's index in the sheet, as the parser reported it. */
  rowIndex: number
}

export interface UncategorizedMerchant {
  merchantId: number
  name: string
  /** Rows this import inserted for the merchant, and their summed amount. */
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
  /** Rows carrying at least one warning. */
  warnings: number
  rows: StatementImportRowResult[]
  uncategorizedMerchants: UncategorizedMerchant[]
  mergeSuggestions: MerchantMergeSuggestion[]
}

/**
 * Import parsed statement rows: record the import, write its rows through the shared
 * write path, and report what happened. Calendar dates become local noon. Credits are
 * imported as credit rows.
 */
export async function importStatement(
  db: AppDb,
  input: StatementImportInput,
  options: IngestOptions
): Promise<StatementImportReport> {
  const dates = input.rows.map((row) => row.date).sort()
  const account = input.meta?.accountNumber?.trim() || null
  const bank = input.template.bank || null

  const record = await createStatementImport(db, {
    templateId: input.template.id,
    templateName: input.template.name,
    bank,
    account,
    fileName: input.fileName,
    periodStart: dates.length > 0 ? localDateFromCalendarDate(dates[0]) : null,
    periodEnd: dates.length > 0 ? localDateFromCalendarDate(dates[dates.length - 1]) : null,
    rowCount: input.rows.length,
  })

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

  let results: IngestRowResult[]
  let createdMerchantIds: number[]
  try {
    ;({ rows: results, createdMerchantIds } = await ingestTransactions(
      db,
      { source: TRANSACTION_SOURCE.Statement, sourceId: record.id, rows },
      options
    ))
  } catch (error) {
    await deleteStatementImport(db, record.id)
    throw error
  }

  const inserted = results.filter((result) => result.kind === 'insert').length
  await updateStatementImportCounts(db, record.id, {
    insertedCount: inserted,
    duplicateCount: results.length - inserted,
  })

  const duplicates: Record<DuplicateConfidence, number> = { ref: 0, strong: 0, weak: 0 }
  for (const result of results) {
    if (result.kind === 'duplicate') duplicates[result.confidence]++
  }

  const merchantNames = new Map((await getMerchants(db)).map((merchant) => [merchant.id, merchant.name]))
  return {
    importId: record.id,
    rowCount: input.rows.length,
    inserted,
    duplicates,
    warnings: results.filter((result) => result.warnings.length > 0).length,
    rows: results.map((result, index) => ({ ...result, rowIndex: input.rows[index].rowIndex })),
    uncategorizedMerchants: uncategorizedMerchants(input.rows, results, merchantNames),
    mergeSuggestions: await mergeSuggestions(db, createdMerchantIds, merchantNames),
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
