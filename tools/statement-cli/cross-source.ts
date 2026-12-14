// The cross-source dry run of ticket #58: an SMS backup and statements for the same period
// go through the app's write path into one ledger, and the command reports how the two
// sources lined up. SMS are read as the app reads them: only messages of approved patterns
// (see sms-patterns.ts) become transactions. Node only and development only: never import
// this from app code.
//
// Standard output carries counts only, so it can be shared. The rows behind the counts
// (message text, narrations, amounts) go only to the --detail file, for review by hand.
import { TRANSACTION_SOURCE, type TransactionType } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import {
  commitStatementImport,
  planStatementImport,
  type StatementImportInput,
  type StatementImportPlan,
} from '@/services/statement-import/import-statement'
import { commitIngest, planIngest } from '@/services/transaction-ingest/ingest-transactions'
import { toLocalCalendarDate } from '@/utils/date/to-local-calendar-date'
import { toMatchCandidates, triageSms } from '@/utils/pattern/triage-sms'
import { accountHintsMatch } from '@/utils/transaction-identity/account-hints-match'
import type { DuplicateConfidence, ReconcileWarning } from '@/utils/transaction-identity/reconcile-transactions'
import * as fs from 'fs'
import * as path from 'path'
import { EXIT, loadStatement, type CliIo } from './commands'
import { table } from './format'
import { INBOX, readSmsBackup } from './sms-backup'
import { loadPatternFile, type LoadedPatterns } from './sms-patterns'
import { selectSms, smsIngestRow, type SmsIngestRow, type SmsSelectionCounts } from './sms-rows'
import type { SMSMessage } from 'rose-sms-reader'

export interface CrossSourceArgs {
  smsFile: string
  /** Pattern file from `pnpm statement patterns`, with the user's decisions. */
  patternsFile: string
  statements: string[]
  password?: string
  windowDays?: number
  /** Where to write the rows behind the counts, for review by hand. Never printed. */
  detailFile?: string
}

/** How an SMS row relates to a statement's account. */
export type SmsScope = 'same-account' | 'same-bank' | 'unknown' | 'other'

const SCOPE_LABEL: Record<Exclude<SmsScope, 'other'>, string> = {
  'same-account': 'same account',
  'same-bank': 'same bank, an account unknown',
  unknown: 'account and bank unknown',
}
const NEAR_MISS_DAYS = 7
/** Read SMS this many days either side of the statements, so a late or early message still meets its row. */
const SMS_MARGIN_DAYS = 7
const DAY_MS = 86400000

interface SmsEntry {
  id: number
  row: SmsIngestRow
  date: string
}

interface StatementReport {
  fileName: string
  period: [string, string]
  rows: number
  hasAccount: boolean
  bySms: Record<DuplicateConfidence, number>
  /** Matches with rows of an earlier statement in this run. */
  byStatement: Record<DuplicateConfidence, number>
  weak: { review: number; sameMerchant: number; accountMissing: number }
  statementOnly: number
  smsInPeriod: Record<SmsScope, number>
  matchedSms: Record<SmsScope, number>
  smsOnly: Record<SmsScope, number>
  /** Statement-only and SMS-only rows of the same amount and type, 2 to 7 days apart, paired one to one. */
  nearMisses: number[]
  /** Reference matches with SMS by days between the two dates: the date plays no part in them. */
  referenceGaps: number[]
  warningsWithSms: Record<ReconcileWarning['kind'], number>
}

interface DetailLine {
  section: 'weak' | 'possible' | 'statement-only' | 'sms-only' | 'near-miss' | 'no-pattern'
  statement?: { file: string; row: number; date: string; type: string; amount: number; narration: string }
  sms?: SmsEntry
  /** A transaction-like message no approved pattern reads: not in the ledger. */
  unread?: { message: SMSMessage; type: TransactionType }
  note?: string
}

interface SmsReading {
  rows: SmsIngestRow[]
  /** Transaction-like messages no approved pattern reads. */
  unread: { message: SMSMessage; type: TransactionType }[]
  /** Matched a rejected pattern, or not a transaction. */
  ignored: number
}

export async function runCrossSource(db: AppDb, args: CrossSourceArgs, io: CliIo): Promise<number> {
  let patterns: LoadedPatterns
  try {
    patterns = loadPatternFile(fs.readFileSync(args.patternsFile, 'utf8'))
  } catch (error) {
    io.out(`Could not read the pattern file: ${error instanceof Error ? error.message : error}`)
    return EXIT.failed
  }
  const messages = readSmsBackup(fs.readFileSync(args.smsFile, 'utf8'))
  const received = messages.filter((message) => message.box === INBOX).map((message) => message.date)
  if (received.length === 0) {
    io.out('The SMS backup has no received messages.')
    return EXIT.failed
  }
  // Only the days the backup covers can be compared
  const covered: [string, string] = [
    toLocalCalendarDate(new Date(Math.min(...received))),
    toLocalCalendarDate(new Date(Math.max(...received))),
  ]

  const inputs: StatementImportInput[] = []
  for (const file of args.statements) {
    const loaded = await loadStatement(db, { file, password: args.password }, io, { showAccount: false })
    if (!loaded) return EXIT.failed
    const input = { ...loaded, rows: loaded.rows.filter((row) => row.date >= covered[0] && row.date <= covered[1]) }
    const leftOut = loaded.rows.length - input.rows.length
    if (leftOut > 0) io.out(`Left out: ${leftOut} rows outside the SMS backup's dates (${covered[0]} .. ${covered[1]})`)
    if (input.rows.length > 0) inputs.push(input)
    io.out()
  }
  if (inputs.length === 0) {
    io.out("No statement rows fall within the SMS backup's dates.")
    return EXIT.failed
  }
  inputs.sort((a, b) => firstDate(a).localeCompare(firstDate(b)))

  const from = new Date(`${inputs.map(firstDate).sort()[0]}T00:00:00`)
  const to = new Date(`${inputs.map(lastDate).sort().reverse()[0]}T00:00:00`)
  from.setDate(from.getDate() - SMS_MARGIN_DAYS)
  to.setDate(to.getDate() + SMS_MARGIN_DAYS + 1)

  const selected = selectSms(messages, { from, to })
  const reading = readWithPatterns(selected.messages, patterns)
  const smsRows = reading.rows
  printSmsCounts(path.basename(args.smsFile), selected.counts, patterns, reading, io)

  const windowDays = args.windowDays
  const smsPlan = await planIngest(db, { source: TRANSACTION_SOURCE.Sms, rows: smsRows }, { windowDays })
  const smsCommit = await commitIngest(db, smsPlan, { sourceId: null }, { encryptNarration: (plain) => plain })
  if (smsCommit.status === 'stale') throw new Error('The ledger changed while writing the SMS rows')
  const smsById = new Map<number, SmsEntry>()
  smsCommit.rows.forEach((result, index) => {
    if (result.kind !== 'insert') return
    const row = smsRows[index]
    smsById.set(result.transactionId, { id: result.transactionId, row, date: toLocalCalendarDate(row.occurredAt) })
  })
  io.out(`SMS ledger: ${smsById.size} rows written, ${smsRows.length - smsById.size} already in the ledger`)

  const linkedSms = new Set<number>()
  const reports: StatementReport[] = []
  const details: DetailLine[] = []
  const finishers: (() => void)[] = []
  for (const input of inputs) {
    const plan = await planStatementImport(db, input, { windowDays })
    const { report, finish } = reportStatement(plan, smsById, linkedSms, details)
    reports.push(report)
    finishers.push(finish)
    const committed = await commitStatementImport(db, plan, {}, { encryptNarration: (plain) => plain })
    if (committed.status === 'stale') throw new Error(`The ledger changed while importing ${input.fileName}`)
  }
  // SMS-only once every statement has had its turn: a later statement may link an SMS
  // that an earlier statement's period and account also cover
  finishers.forEach((finish) => finish())

  reports.forEach((report) => printReport(report, io))
  if (reports.length > 1) printReport(totalOf(reports), io)

  for (const unread of reading.unread) details.push({ section: 'no-pattern', unread })
  if (args.detailFile) {
    fs.writeFileSync(args.detailFile, detailTsv(details))
    io.out()
    io.out(`Rows behind the counts written to ${args.detailFile} (${details.length} lines). Do not share it.`)
  }
  return EXIT.ok
}

function reportStatement(
  plan: StatementImportPlan,
  smsById: ReadonlyMap<number, SmsEntry>,
  linkedSms: Set<number>,
  details: DetailLine[]
): { report: StatementReport; finish: () => void } {
  const { input } = plan
  const period: [string, string] = [firstDate(input), lastDate(input)]
  const report: StatementReport = {
    fileName: input.fileName,
    period,
    rows: input.rows.length,
    hasAccount: Boolean(plan.account),
    bySms: { ref: 0, strong: 0, weak: 0, possible: 0 },
    byStatement: { ref: 0, strong: 0, weak: 0, possible: 0 },
    weak: { review: 0, sameMerchant: 0, accountMissing: 0 },
    statementOnly: 0,
    smsInPeriod: { 'same-account': 0, 'same-bank': 0, unknown: 0, other: 0 },
    matchedSms: { 'same-account': 0, 'same-bank': 0, unknown: 0, other: 0 },
    smsOnly: { 'same-account': 0, 'same-bank': 0, unknown: 0, other: 0 },
    nearMisses: [],
    referenceGaps: [],
    warningsWithSms: { refund: 0, transfer: 0, 'reference-mismatch': 0 },
  }
  const statementDetail = (position: number) => {
    const row = input.rows[position]
    return {
      file: input.fileName,
      row: row.rowIndex + 1,
      date: row.date,
      type: row.type,
      amount: row.amount,
      narration: row.narration,
    }
  }

  const statementOnly: number[] = []
  plan.rows.forEach((row, position) => {
    for (const warning of row.warnings) {
      if (smsById.has(warning.existingId)) report.warningsWithSms[warning.kind] += 1
    }
    if (row.kind === 'insert') {
      report.statementOnly += 1
      statementOnly.push(position)
      return
    }
    const sms = smsById.get(row.existingId)
    if (!sms) {
      report.byStatement[row.confidence] += 1
      return
    }
    report.bySms[row.confidence] += 1
    if (row.confidence === 'ref') {
      const gap = Math.abs(dayNumber(sms.date) - dayNumber(input.rows[position].date))
      report.referenceGaps[gap] = (report.referenceGaps[gap] ?? 0) + 1
    }
    report.matchedSms[scopeOf(sms.row, plan)] += 1
    linkedSms.add(sms.id)
    if (row.confidence === 'possible') {
      const gap = Math.abs(dayNumber(sms.date) - dayNumber(input.rows[position].date))
      details.push({ section: 'possible', statement: statementDetail(position), sms, note: `${gap} days, review` })
      return
    }
    if (row.confidence !== 'weak') return
    if (row.needsReview) report.weak.review += 1
    else report.weak.sameMerchant += 1
    if (!sms.row.account || !plan.account) report.weak.accountMissing += 1
    details.push({
      section: 'weak',
      statement: statementDetail(position),
      sms,
      note: row.needsReview ? 'review' : 'same merchant',
    })
  })

  /** SMS-only rows and near misses; call once all statements have linked their SMS. */
  const finish = () => {
    const smsOnly: SmsEntry[] = []
    for (const sms of smsById.values()) {
      if (sms.date < period[0] || sms.date > period[1]) continue
      const scope = scopeOf(sms.row, plan)
      report.smsInPeriod[scope] += 1
      if (scope === 'other' || linkedSms.has(sms.id)) continue
      report.smsOnly[scope] += 1
      smsOnly.push(sms)
    }

    // Closest gap first, each row used once
    const misses: { position: number; sms: SmsEntry; gap: number }[] = []
    for (const position of statementOnly) {
      const row = input.rows[position]
      for (const sms of smsOnly) {
        if (Math.round(sms.row.amount * 100) !== Math.round(row.amount * 100) || sms.row.type !== row.type) continue
        const gap = Math.abs(dayNumber(sms.date) - dayNumber(row.date))
        if (gap <= NEAR_MISS_DAYS) misses.push({ position, sms, gap })
      }
    }
    misses.sort((a, b) => a.gap - b.gap || a.position - b.position || a.sms.id - b.sms.id)
    const usedPositions = new Set<number>()
    const usedSms = new Set<number>()
    for (const miss of misses) {
      if (usedPositions.has(miss.position) || usedSms.has(miss.sms.id)) continue
      usedPositions.add(miss.position)
      usedSms.add(miss.sms.id)
      report.nearMisses[miss.gap] = (report.nearMisses[miss.gap] ?? 0) + 1
      details.push({
        section: 'near-miss',
        statement: statementDetail(miss.position),
        sms: miss.sms,
        note: `${miss.gap} days`,
      })
    }
    for (const position of statementOnly) {
      if (!usedPositions.has(position))
        details.push({ section: 'statement-only', statement: statementDetail(position) })
    }
    for (const sms of smsOnly) {
      if (!usedSms.has(sms.id)) {
        details.push({
          section: 'sms-only',
          sms,
          note: SCOPE_LABEL[scopeOf(sms.row, plan) as keyof typeof SCOPE_LABEL],
        })
      }
    }
  }
  return { report, finish }
}

/** How an SMS row relates to the statement: by account when both are known, else by bank. */
export function scopeOf(
  sms: Pick<SmsIngestRow, 'account' | 'bank'>,
  statement: Pick<StatementImportPlan, 'account' | 'bank'>
): SmsScope {
  if (sms.account && statement.account) {
    return accountHintsMatch(sms.account, statement.account) ? 'same-account' : 'other'
  }
  if (sms.bank && statement.bank) return sms.bank === statement.bank ? 'same-bank' : 'other'
  return 'unknown'
}

/** The app's triage with the file's patterns: approved patterns' messages become rows. */
function readWithPatterns(messages: SMSMessage[], patterns: LoadedPatterns): SmsReading {
  const triage = triageSms(messages, {
    activeCandidates: toMatchCandidates(patterns.active),
    rejectedCandidates: toMatchCandidates(patterns.rejected),
  })
  return {
    rows: triage.extracted.map((extracted) =>
      smsIngestRow(extracted.sms, {
        patternId: extracted.patternId,
        type: extracted.type,
        amount: extracted.amount,
        merchantRaw: extracted.merchantRaw,
      })
    ),
    unread: triage.candidates.map((candidate) => ({ message: candidate.sms, type: candidate.type })),
    ignored: triage.ignored,
  }
}

function printSmsCounts(
  fileName: string,
  counts: SmsSelectionCounts,
  patterns: LoadedPatterns,
  reading: SmsReading,
  io: CliIo
): void {
  const read = reading.rows
  const unread = reading.unread
  const count = <T extends { type: TransactionType }>(list: T[], type: TransactionType) =>
    list.filter((item) => item.type === type).length
  io.out(`SMS backup: ${fileName}`)
  io.out(
    `  ${counts.read} messages; dropped ${counts.notInbox} not in the inbox, ${counts.outOfRange} outside the statements' dates ` +
      `(± ${SMS_MARGIN_DAYS} days), ${counts.otherSender} from other senders, ${counts.repeated} repeated; ` +
      `${counts.kept} kept (${counts.senderWithoutSuffix} from senders without a -S/-T suffix)`
  )
  io.out(
    `  patterns: ${patterns.active.length} approved, ${patterns.rejected.length} rejected, ${patterns.undecided} undecided (not used)`
  )
  io.out(
    `  read by approved patterns: ${read.length} (${count(read, 'debit')} debit, ${count(read, 'credit')} credit); ` +
      `ignored (rejected pattern or not a transaction): ${reading.ignored}; ` +
      `transaction-like with no approved pattern, left out: ${unread.length} (${count(unread, 'debit')} debit, ${count(unread, 'credit')} credit)`
  )
  io.out(
    `  of the ${read.length} read: ${read.filter((row) => row.ref).length} with a reference, ` +
      `${read.filter((row) => row.account).length} with an account, ${read.filter((row) => row.bank).length} with a bank`
  )
}

function printReport(report: StatementReport, io: CliIo): void {
  const sum = (counts: Record<string, number>, ...keys: string[]) => keys.reduce((total, key) => total + counts[key], 0)
  const { bySms, byStatement, weak } = report
  const scopes = Object.keys(SCOPE_LABEL) as (keyof typeof SCOPE_LABEL)[]
  io.out()
  io.out(
    `${report.fileName}  ${report.period[0]} .. ${report.period[1]}, ${report.rows} rows, account ${report.hasAccount ? 'read' : 'not read'}`
  )
  table([
    ['matched with SMS by reference', String(bySms.ref)],
    ['  by days between the SMS and the statement date', histogram(report.referenceGaps)],
    ['matched with SMS by fallback, strong', String(bySms.strong)],
    ['matched with SMS by fallback, weak', String(bySms.weak)],
    ['  weak: same merchant (linked without asking)', String(weak.sameMerchant)],
    ['  weak: review questions', String(weak.review)],
    ['  weak: an account missing on one side', String(weak.accountMissing)],
    ['possible match with SMS, 2-3 days apart (always a review question)', String(bySms.possible)],
    [
      'matched with an earlier statement (ref/strong/weak/possible)',
      `${byStatement.ref}/${byStatement.strong}/${byStatement.weak}/${byStatement.possible}`,
    ],
    ['statement only', String(report.statementOnly)],
    ['SMS in the period (excluding other accounts and banks)', String(sum(report.smsInPeriod, ...scopes))],
    ...scopes.map((scope) => [
      `  ${SCOPE_LABEL[scope]}: matched / SMS only`,
      `${report.matchedSms[scope]}/${report.smsOnly[scope]}`,
    ]),
    ['SMS only', String(sum(report.smsOnly, ...scopes))],
    ['near misses (same amount and type, statement only x SMS only), by days apart', histogram(report.nearMisses)],
    [
      'shared reference with an SMS row, not a duplicate (refund/transfer/mismatch)',
      `${report.warningsWithSms.refund}/${report.warningsWithSms.transfer}/${report.warningsWithSms['reference-mismatch']}`,
    ],
  ]).forEach((line) => io.out(line))
}

function totalOf(reports: StatementReport[]): StatementReport {
  const add = <T extends Record<string, number>>(pick: (report: StatementReport) => T): T => {
    const total = { ...pick(reports[0]) }
    for (const report of reports.slice(1)) {
      for (const key of Object.keys(total) as (keyof T)[]) total[key] = (total[key] + pick(report)[key]) as T[keyof T]
    }
    return total
  }
  const sumHistograms = (pick: (report: StatementReport) => number[]) => {
    const total: number[] = []
    for (const report of reports) pick(report).forEach((count, gap) => (total[gap] = (total[gap] ?? 0) + (count ?? 0)))
    return total
  }
  const nearMisses: number[] = []
  for (const report of reports)
    report.nearMisses.forEach((count, gap) => (nearMisses[gap] = (nearMisses[gap] ?? 0) + (count ?? 0)))
  return {
    fileName: 'All statements',
    period: [
      reports.map((r) => r.period[0]).sort()[0],
      reports
        .map((r) => r.period[1])
        .sort()
        .reverse()[0],
    ],
    rows: reports.reduce((total, report) => total + report.rows, 0),
    hasAccount: reports.every((report) => report.hasAccount),
    bySms: add((r) => r.bySms),
    byStatement: add((r) => r.byStatement),
    weak: add((r) => r.weak),
    statementOnly: reports.reduce((total, report) => total + report.statementOnly, 0),
    smsInPeriod: add((r) => r.smsInPeriod),
    matchedSms: add((r) => r.matchedSms),
    smsOnly: add((r) => r.smsOnly),
    nearMisses,
    referenceGaps: sumHistograms((r) => r.referenceGaps),
    warningsWithSms: add((r) => r.warningsWithSms),
  }
}

function detailTsv(lines: DetailLine[]): string {
  const clean = (text: string | number | null | undefined) =>
    String(text ?? '')
      .replace(/\s+/g, ' ')
      .trim()
  const header = [
    'section',
    'note',
    'statement file',
    'sheet row',
    'statement date',
    'type',
    'statement amount',
    'narration',
    'sms date',
    'sms sender',
    'sms amount',
    'sms account',
    'sms bank',
    'sms merchant',
    'sms reference',
    'sms pattern',
    'sms text',
  ]
  const rows = lines.map((line) => {
    const { statement, sms, unread } = line
    const message = sms?.row.message ?? unread?.message
    return [
      line.section,
      line.note,
      statement?.file,
      statement?.row,
      statement?.date,
      statement?.type ?? sms?.row.type ?? unread?.type,
      statement?.amount,
      statement?.narration,
      sms?.date ?? (unread ? toLocalCalendarDate(new Date(unread.message.date)) : ''),
      message?.address,
      sms?.row.amount,
      sms?.row.account,
      sms?.row.bank,
      sms?.row.merchantName,
      sms?.row.ref,
      sms?.row.patternId,
      message?.body,
    ].map(clean)
  })
  return [header, ...rows].map((cells) => cells.join('\t')).join('\n') + '\n'
}

/** "0d:12 1d:3" for counts by days apart, or "0" when there are none. */
function histogram(counts: number[]): string {
  return counts.flatMap((count, gap) => (count ? [`${gap}d:${count}`] : [])).join(' ') || '0'
}

function firstDate(input: StatementImportInput): string {
  return input.rows.map((row) => row.date).sort()[0]
}

function lastDate(input: StatementImportInput): string {
  return input.rows
    .map((row) => row.date)
    .sort()
    .reverse()[0]
}

function dayNumber(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / DAY_MS
}
