import type { TransactionType } from '@/db/schema'

import { accountHintsMatch } from './account-hints-match'
import { matchableReferenceNumber } from './matchable-reference-number'
import { normalizeUtr } from './normalize-utr'

export interface ReconcileTransaction {
  amount: number
  type: TransactionType
  /** Calendar date, yyyy-MM-dd. */
  date: string
  account?: string | null
  bank?: string | null
  /** UPI / IMPS reference, or an NEFT / RTGS UTR. */
  refNumber?: string | null
}

export interface ExistingTransaction extends ReconcileTransaction {
  id: number
  parentId: number | null
  deletedAt: Date | null
}

export type DuplicateConfidence = 'ref' | 'strong' | 'weak'

/**
 * A row that shares a reference or UTR with the incoming row but is not its duplicate.
 * - `refund`: same amount, opposite type, and not known to be another account. The expected
 *   refund or reversal shape.
 * - `transfer`: same amount, opposite type, and both accounts known and different. The two
 *   legs of a move between the user's own accounts.
 * - `reference-mismatch`: different amount. The reference capture is suspect.
 */
export interface ReconcileWarning {
  kind: 'refund' | 'transfer' | 'reference-mismatch'
  existingId: number
}

/** Fields blank on the existing row that the incoming row can fill. */
export interface TransactionFill {
  account?: string
  bank?: string
  refNumber?: string
}

export interface InsertDecision {
  kind: 'insert'
  warnings: ReconcileWarning[]
}

export interface DuplicateDecision {
  kind: 'duplicate'
  existingId: number
  confidence: DuplicateConfidence
  fill: TransactionFill
  warnings: ReconcileWarning[]
}

export type ReconcileDecision = InsertDecision | DuplicateDecision

export interface ReconcileOptions {
  /** How many calendar days apart two rows without a shared reference may be. Default 1. */
  windowDays?: number
}

interface PreparedTransaction {
  amountPaise: number
  type: TransactionType
  day: number
  account: string | null | undefined
  reference: string | undefined
  utr: string | undefined
}

interface Candidate {
  incomingIndex: number
  existingIndex: number
  confidence: DuplicateConfidence
  dayDistance: number
}

export const DEFAULT_WINDOW_DAYS = 1
const DAY_MS = 86400000
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const CONFIDENCE_RANK: Record<DuplicateConfidence, number> = { ref: 0, strong: 1, weak: 2 }

/**
 * Decide, for each incoming transaction, whether it is already among the existing ones.
 * Returns one decision per incoming row, in the same order.
 *
 * A shared reference (9 to 12 digits) with the same amount and type is a duplicate. Rows
 * with different references never match. A shared NEFT / RTGS UTR only raises warnings:
 * it never makes a duplicate and never blocks one. Otherwise rows match on amount, type and dates
 * within `windowDays`, unless both accounts are known and differ. Pairs are made one to
 * one, reference matches first, then closest date. Only top-level existing rows take part;
 * soft-deleted ones do, so a deleted row is not imported again. Incoming rows are never
 * matched against each other.
 */
export function reconcileTransactions(
  incoming: readonly ReconcileTransaction[],
  existing: readonly ExistingTransaction[],
  options: ReconcileOptions = {}
): ReconcileDecision[] {
  const windowDays = options.windowDays ?? DEFAULT_WINDOW_DAYS
  const preparedExisting = existing.map(prepare)
  const byReference = new Map<string, number[]>()
  const byUtr = new Map<string, number[]>()
  const byAmountAndType = new Map<string, number[]>()

  existing.forEach((row, index) => {
    if (row.parentId !== null && row.parentId !== undefined) return
    const prepared = preparedExisting[index]
    if (prepared.reference) pushTo(byReference, prepared.reference, index)
    if (prepared.utr) pushTo(byUtr, prepared.utr, index)
    pushTo(byAmountAndType, amountAndTypeKey(prepared), index)
  })

  const warnings: ReconcileWarning[][] = incoming.map(() => [])
  const candidates: Candidate[] = []

  incoming.forEach((row, incomingIndex) => {
    const left = prepare(row)

    if (left.reference) {
      for (const existingIndex of byReference.get(left.reference) ?? []) {
        const right = preparedExisting[existingIndex]
        const dayDistance = Math.abs(left.day - right.day)
        if (left.amountPaise === right.amountPaise && left.type === right.type) {
          candidates.push({ incomingIndex, existingIndex, confidence: 'ref', dayDistance })
          continue
        }
        warnings[incomingIndex].push({
          kind: referenceWarningKind(left, right),
          existingId: existing[existingIndex].id,
        })
      }
    }

    for (const existingIndex of byUtr.get(left.utr ?? '') ?? []) {
      const right = preparedExisting[existingIndex]
      if (left.amountPaise === right.amountPaise && left.type === right.type) continue
      warnings[incomingIndex].push({ kind: referenceWarningKind(left, right), existingId: existing[existingIndex].id })
    }

    for (const existingIndex of byAmountAndType.get(amountAndTypeKey(left)) ?? []) {
      const right = preparedExisting[existingIndex]
      // Both references known: the reference decides, never the fallback
      if (left.reference && right.reference) continue

      const dayDistance = Math.abs(left.day - right.day)
      if (!(dayDistance <= windowDays)) continue

      const bothAccountsKnown = hasAccount(left.account) && hasAccount(right.account)
      const accountsMatch = bothAccountsKnown && accountHintsMatch(left.account, right.account)
      if (bothAccountsKnown && !accountsMatch) continue

      const confidence = accountsMatch && dayDistance === 0 ? 'strong' : 'weak'
      candidates.push({ incomingIndex, existingIndex, confidence, dayDistance })
    }
  })

  candidates.sort(
    (a, b) =>
      CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence] ||
      compareDistance(a.dayDistance, b.dayDistance) ||
      a.incomingIndex - b.incomingIndex ||
      existing[a.existingIndex].id - existing[b.existingIndex].id
  )

  const matchByIncoming = new Map<number, Candidate>()
  const takenExisting = new Set<number>()
  for (const candidate of candidates) {
    if (matchByIncoming.has(candidate.incomingIndex) || takenExisting.has(candidate.existingIndex)) continue
    matchByIncoming.set(candidate.incomingIndex, candidate)
    takenExisting.add(candidate.existingIndex)
  }

  return incoming.map((row, incomingIndex): ReconcileDecision => {
    const match = matchByIncoming.get(incomingIndex)
    if (!match) return { kind: 'insert', warnings: warnings[incomingIndex] }

    const target = existing[match.existingIndex]
    return {
      kind: 'duplicate',
      existingId: target.id,
      confidence: match.confidence,
      fill: fillFrom(row, target),
      warnings: warnings[incomingIndex],
    }
  })
}

function referenceWarningKind(left: PreparedTransaction, right: PreparedTransaction): ReconcileWarning['kind'] {
  if (left.amountPaise !== right.amountPaise) return 'reference-mismatch'
  const otherAccount =
    hasAccount(left.account) && hasAccount(right.account) && !accountHintsMatch(left.account, right.account)
  return otherAccount ? 'transfer' : 'refund'
}

function prepare(row: ReconcileTransaction): PreparedTransaction {
  return {
    amountPaise: Math.round(row.amount * 100),
    type: row.type,
    day: toDayNumber(row.date),
    account: row.account,
    reference: matchableReferenceNumber(row.refNumber),
    utr: normalizeUtr(row.refNumber),
  }
}

/** Days since the epoch for a yyyy-MM-dd date, or NaN when the text is not one. */
function toDayNumber(date: string): number {
  const match = CALENDAR_DATE.exec(date)
  if (!match) return Number.NaN
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS
}

/** Orders distances ascending, with unknown (NaN) distances last. */
function compareDistance(a: number, b: number): number {
  if (Number.isNaN(a) || Number.isNaN(b)) return Number(Number.isNaN(a)) - Number(Number.isNaN(b))
  return a - b
}

function amountAndTypeKey(row: PreparedTransaction): string {
  return `${row.amountPaise}:${row.type}`
}

function hasAccount(value: string | null | undefined): boolean {
  return /\d/.test(value ?? '')
}

function isBlank(value: string | null | undefined): boolean {
  return (value ?? '').trim() === ''
}

function fillFrom(incoming: ReconcileTransaction, target: ExistingTransaction): TransactionFill {
  const fill: TransactionFill = {}
  if (isBlank(target.account) && !isBlank(incoming.account)) fill.account = incoming.account?.trim()
  if (isBlank(target.bank) && !isBlank(incoming.bank)) fill.bank = incoming.bank?.trim()

  const reference = matchableReferenceNumber(incoming.refNumber) ?? normalizeUtr(incoming.refNumber)
  if (isBlank(target.refNumber) && reference) fill.refNumber = reference

  return fill
}

function pushTo(map: Map<string, number[]>, key: string, value: number): void {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
