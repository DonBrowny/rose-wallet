import type { TransactionType } from '@/db/schema'

import { accountHintsMatch } from './account-hints-match'
import { matchableReferenceNumber } from './matchable-reference-number'
import { minCostMaxMatching } from './min-cost-max-matching'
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

/**
 * - `ref`: same reference, amount and type.
 * - `strong`: no shared reference; same amount, type, account and day.
 * - `weak`: no shared reference; same amount and type within the window, an account unknown
 *   or the days differing.
 * - `possible`: same amount and type, further apart than the window but within the review
 *   window. Paired only among rows the other kinds left alone; always for the user to confirm.
 */
export type DuplicateConfidence = 'ref' | 'strong' | 'weak' | 'possible'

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
  /**
   * How many calendar days apart a `possible` pair may be, for rows nothing else matched.
   * Default 3. At or below `windowDays`, there are no possible pairs.
   */
  reviewWindowDays?: number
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
export const DEFAULT_REVIEW_WINDOW_DAYS = 3
const DAY_MS = 86400000
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Decide, for each incoming transaction, whether it is already among the existing ones.
 * Returns one decision per incoming row, in the same order.
 *
 * A shared reference (9 to 12 digits) with the same amount and type is a duplicate. Rows
 * with different references never match. A shared NEFT / RTGS UTR only raises warnings:
 * it never makes a duplicate and never blocks one. Otherwise rows match on amount, type and dates
 * within `windowDays`, unless both accounts are known and differ. Pairs are made one to
 * one: reference matches first (closest date first); then, among rows of the same amount and
 * type, the pairing with the most pairs, then the smallest total day distance, then the most
 * `strong` pairs. Ties go to earlier incoming rows and lower existing ids. Rows still alone
 * are then paired the same way up to `reviewWindowDays` apart, as `possible` duplicates for
 * the user to confirm: a card may post days after its SMS. Only top-level existing rows take part;
 * soft-deleted ones do, so a deleted row is not imported again. Incoming rows are never
 * matched against each other.
 */
export function reconcileTransactions(
  incoming: readonly ReconcileTransaction[],
  existing: readonly ExistingTransaction[],
  options: ReconcileOptions = {}
): ReconcileDecision[] {
  const windowDays = options.windowDays ?? DEFAULT_WINDOW_DAYS
  const reviewWindowDays = options.reviewWindowDays ?? DEFAULT_REVIEW_WINDOW_DAYS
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
  const referenceCandidates: Candidate[] = []
  const fallbackCandidates: Candidate[] = []
  const possibleCandidates: Candidate[] = []

  incoming.forEach((row, incomingIndex) => {
    const left = prepare(row)

    if (left.reference) {
      for (const existingIndex of byReference.get(left.reference) ?? []) {
        const right = preparedExisting[existingIndex]
        const dayDistance = Math.abs(left.day - right.day)
        if (left.amountPaise === right.amountPaise && left.type === right.type) {
          referenceCandidates.push({ incomingIndex, existingIndex, confidence: 'ref', dayDistance })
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
      if (!(dayDistance <= Math.max(windowDays, reviewWindowDays))) continue

      const bothAccountsKnown = hasAccount(left.account) && hasAccount(right.account)
      const accountsMatch = bothAccountsKnown && accountHintsMatch(left.account, right.account)
      if (bothAccountsKnown && !accountsMatch) continue

      if (dayDistance > windowDays) {
        possibleCandidates.push({ incomingIndex, existingIndex, confidence: 'possible', dayDistance })
        continue
      }
      const confidence = accountsMatch && dayDistance === 0 ? 'strong' : 'weak'
      fallbackCandidates.push({ incomingIndex, existingIndex, confidence, dayDistance })
    }
  })

  // References first: closest date, then incoming order, then lowest existing id
  referenceCandidates.sort(
    (a, b) =>
      compareDistance(a.dayDistance, b.dayDistance) ||
      a.incomingIndex - b.incomingIndex ||
      existing[a.existingIndex].id - existing[b.existingIndex].id
  )
  const matchByIncoming = new Map<number, Candidate>()
  const takenExisting = new Set<number>()
  for (const candidate of referenceCandidates) {
    if (matchByIncoming.has(candidate.incomingIndex) || takenExisting.has(candidate.existingIndex)) continue
    matchByIncoming.set(candidate.incomingIndex, candidate)
    takenExisting.add(candidate.existingIndex)
  }

  // Then within the window; then, only among rows still alone, the possible pairs. Separate
  // passes, so a possible pair can never take the place of a pair within the window.
  for (const pass of [fallbackCandidates, possibleCandidates]) {
    const open = pass.filter(
      (candidate) => !matchByIncoming.has(candidate.incomingIndex) && !takenExisting.has(candidate.existingIndex)
    )
    for (const candidate of pairFallback(open, existing)) {
      matchByIncoming.set(candidate.incomingIndex, candidate)
      takenExisting.add(candidate.existingIndex)
    }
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

/**
 * Pair rows without a shared reference. Within each group of rows linked by candidates (same
 * amount and type, dates within the window), take the pairing with the most pairs, then the
 * smallest total day distance, then the most `strong` pairs.
 *
 * Most pairs first, because closest-date-first breaks chains of recurring same-amount
 * payments: when every row of one side is a day late, a row takes the next day's identical
 * payment, whose own partner is left alone and stored twice. Among equally good pairings,
 * earlier incoming rows and lower existing ids win, as they did before.
 */
function pairFallback(candidates: readonly Candidate[], existing: readonly ExistingTransaction[]): Candidate[] {
  const incomingNode = (index: number) => index * 2
  const existingNode = (index: number) => index * 2 + 1
  const parent = new Map<number, number>()
  const find = (node: number): number => {
    let root = node
    while (parent.has(root) && parent.get(root) !== root) root = parent.get(root) as number
    parent.set(node, root)
    return root
  }
  for (const candidate of candidates) {
    parent.set(find(incomingNode(candidate.incomingIndex)), find(existingNode(candidate.existingIndex)))
  }

  const groups = new Map<number, Candidate[]>()
  for (const candidate of candidates) pushTo(groups, find(incomingNode(candidate.incomingIndex)), candidate)

  const pairs: Candidate[] = []
  for (const group of groups.values()) pairs.push(...pairGroup(group, existing))
  return pairs
}

function pairGroup(group: readonly Candidate[], existing: readonly ExistingTransaction[]): Candidate[] {
  // Local indices in tie-break order: incoming order, then lowest existing id
  const lefts = [...new Set(group.map((candidate) => candidate.incomingIndex))].sort((a, b) => a - b)
  const rights = [...new Set(group.map((candidate) => candidate.existingIndex))].sort(
    (a, b) => existing[a].id - existing[b].id || a - b
  )
  const leftOf = new Map(lefts.map((index, local) => [index, local]))
  const rightOf = new Map(rights.map((index, local) => [index, local]))

  // Day distance dominates; a weak pair costs one more than a strong pair on the same day
  const dayCost = group.length + 1
  const edgeCost = (candidate: Candidate) =>
    candidate.dayDistance * dayCost + (candidate.confidence === 'strong' ? 0 : 1)
  const edges = new Map<number, Candidate>()
  const key = (left: number, right: number) => left * rights.length + right
  const rightsOfLeft: number[][] = lefts.map(() => [])
  const leftsOfRight: number[][] = rights.map(() => [])
  for (const candidate of group) {
    const left = leftOf.get(candidate.incomingIndex) as number
    const right = rightOf.get(candidate.existingIndex) as number
    edges.set(key(left, right), candidate)
    rightsOfLeft[left].push(right)
    leftsOfRight[right].push(left)
  }
  rightsOfLeft.forEach((list) => list.sort((a, b) => a - b))
  leftsOfRight.forEach((list) => list.sort((a, b) => a - b))
  const cost = (left: number, right: number) => edgeCost(edges.get(key(left, right)) as Candidate)

  const match = minCostMaxMatching(
    lefts.length,
    rights.length,
    group.map((candidate) => ({
      left: leftOf.get(candidate.incomingIndex) as number,
      right: rightOf.get(candidate.existingIndex) as number,
      cost: edgeCost(candidate),
    }))
  )
  const owner = new Array<number>(rights.length).fill(-1)
  match.forEach((right, left) => {
    if (right !== -1) owner[right] = left
  })
  const pair = (left: number, right: number) => {
    match[left] = right
    owner[right] = left
  }

  // Move to the tie-break order without losing a pair or adding cost. Each step lowers the
  // paired incoming positions, else the paired existing positions, else the crossings, so it ends.
  for (let changed = true; changed;) {
    changed = false
    for (let right = 0; right < rights.length; right += 1) {
      const holder = owner[right]
      if (holder === -1) continue
      const earlier = leftsOfRight[right].find(
        (left) => left < holder && match[left] === -1 && cost(left, right) <= cost(holder, right)
      )
      if (earlier === undefined) continue
      match[holder] = -1
      pair(earlier, right)
      changed = true
    }
    for (let left = 0; left < lefts.length; left += 1) {
      const held = match[left]
      if (held === -1) continue
      const lower = rightsOfLeft[left].find(
        (right) => right < held && owner[right] === -1 && cost(left, right) <= cost(left, held)
      )
      if (lower === undefined) continue
      owner[held] = -1
      pair(left, lower)
      changed = true
    }
    for (let left = 0; left < lefts.length; left += 1) {
      const held = match[left]
      if (held === -1) continue
      for (const right of rightsOfLeft[left]) {
        const other = owner[right]
        if (right >= held || other <= left || !edges.has(key(other, held))) continue
        if (cost(left, right) + cost(other, held) > cost(left, held) + cost(other, right)) continue
        pair(left, right)
        pair(other, held)
        changed = true
        break
      }
    }
  }

  return match.flatMap((right, left) => (right === -1 ? [] : [edges.get(key(left, right)) as Candidate]))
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

/** What is blank on the existing row and the incoming one has. */
export function fillFrom(incoming: ReconcileTransaction, target: ExistingTransaction): TransactionFill {
  const fill: TransactionFill = {}
  if (isBlank(target.account) && !isBlank(incoming.account)) fill.account = incoming.account?.trim()
  if (isBlank(target.bank) && !isBlank(incoming.bank)) fill.bank = incoming.bank?.trim()

  const reference = matchableReferenceNumber(incoming.refNumber) ?? normalizeUtr(incoming.refNumber)
  if (isBlank(target.refNumber) && reference) fill.refNumber = reference

  return fill
}

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
