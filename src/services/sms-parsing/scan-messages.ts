import { PATTERN_STATUS, SMS_MATCH_STATUS, TRANSACTION_TYPE } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { ensurePatternSmsGroupLink, getPatterns } from '@/services/database/patterns-repository'
import { getTakenBackSmsIds, updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { fetchLastScanAdditions } from '@/services/database/transactions-repository'
import { addSureSms } from '@/services/transaction-ingest/save-sms-transaction'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { nextReadStart } from './next-read-start'
import { fetchReviewQueue, type QueuedSpend } from './review-queue'
import { SMSPermissionService } from './sms-permission-service'
import { SmsReadError } from './sms-read-error'
import { SmsSyncService } from './sms-sync-service'

export interface ScanResult {
  /** How the read of the phone's messages went. `off`: Rose has no SMS access. */
  inbox: 'read' | 'failed' | 'off'
  /** Whether it added spends without asking (fetchLastScanAdditions has them). */
  hasAdded: boolean
}

let running: Promise<ScanResult> | undefined

/**
 * Reads the phone's messages since the last scan, and adds the spends Rose is sure about. The rest waits for review.
 * Runs only when the user asks for it, and never asks for SMS access. A call while a scan runs joins it.
 */
export function scanMessages(): Promise<ScanResult> {
  running ??= runScan().finally(() => {
    running = undefined
  })
  return running
}

async function runScan(): Promise<ScanResult> {
  if (!(await hasSmsAccess())) return { inbox: 'off', hasAdded: false }
  try {
    await readNewMessages()
  } catch (error) {
    if (!(error instanceof SmsReadError)) throw error
    console.warn('Reading the phone’s messages failed', error)
    // Access can be taken away between the check and the read.
    return { inbox: (await hasSmsAccess()) ? 'failed' : 'off', hasAdded: false }
  }
  return { inbox: 'read', hasAdded: await addSureSpends() }
}

async function hasSmsAccess(): Promise<boolean> {
  return (await SMSPermissionService.checkPermission()).granted
}

function getOneMonthAgoTimestamp(): number {
  const d = new Date()
  d.setMonth(d.getMonth() - 1)
  return d.getTime()
}

/** Stores the messages that arrived since the last scan. */
async function readNewMessages(): Promise<void> {
  const endTimestamp = Date.now()
  const startTimestamp =
    nextReadStart(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT), endTimestamp) ?? getOneMonthAgoTimestamp()
  await SmsSyncService.syncWithQueue({ startTimestamp, endTimestamp })
  // Everything Android has stored up to here is in the queue now, reviewed or not.
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, endTimestamp)
}

/**
 * Adds the queued spends Rose is sure about, the oldest first: of two that may be one, the later one is asked about.
 * What is sure is decided before the first is added, so no spend is filed on the word of another in the same scan.
 *
 * Each expense is its own write. A scan cut short goes on as the same scan the next time, so its result has every spend
 * the user was not told about, and none is added twice: the queue leaves out one that has its expense already.
 */
async function addSureSpends(): Promise<boolean> {
  const db = getDrizzleDb()
  const unfinished = storage.getNumber(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  const scanAt = new Date(unfinished ?? Date.now())

  const queue = await fetchReviewQueue({ exceptScan: scanAt })
  const approved = await approvedFormatIds()
  const takenBack = new Set(await getTakenBackSmsIds(db))
  storage.set(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT, scanAt.getTime())
  let hasAdded = unfinished !== undefined && (await hasAdditions(scanAt))
  for (const spend of queue.reverse()) {
    if (!canAdd(spend, approved) || takenBack.has(spend.smsId)) continue
    if (await addSpend(spend, scanAt)) hasAdded = true
  }
  storage.remove(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  return hasAdded
}

/** Something this scan added before it was cut short is still there. The database keeps whole seconds. */
async function hasAdditions(scanAt: Date): Promise<boolean> {
  const last = await fetchLastScanAdditions(getDrizzleDb())
  return last?.scanAt.getTime() === Math.floor(scanAt.getTime() / 1000) * 1000
}

async function approvedFormatIds(): Promise<Set<number>> {
  const { active } = await getPatterns()
  return new Set(active.filter(({ status }) => status === PATTERN_STATUS.Approved).map(({ id }) => id))
}

/**
 * A message is matched with a format by how alike they are, and every format counts as money out. So a failed payment,
 * or money that came in, can pass for a spend: the user decides about those.
 */
function canAdd({ sure, patternId, body }: QueuedSpend, approved: ReadonlySet<number>): boolean {
  return (
    sure !== null &&
    patternId !== undefined &&
    approved.has(patternId) &&
    isTransactionCandidate(body) === TRANSACTION_TYPE.Debit
  )
}

async function addSpend({ sure, smsId, patternId, ...spend }: QueuedSpend, scanAt: Date): Promise<boolean> {
  if (!sure || patternId === undefined) return false
  const isAdded = await addSureSms(
    getDrizzleDb(),
    {
      smsId,
      occurredAt: new Date(spend.date),
      sender: spend.sender,
      body: spend.body,
      amount: spend.amount,
      type: spend.type,
      merchantName: spend.merchantRaw,
    },
    sure,
    scanAt
  )
  if (!isAdded) return false
  await updateSmsMatchStatusByIds([smsId], SMS_MATCH_STATUS.Matched)
  await ensurePatternSmsGroupLink(patternId, smsId)
  return true
}
