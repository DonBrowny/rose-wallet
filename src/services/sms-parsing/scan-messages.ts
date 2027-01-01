import { getDrizzleDb } from '@/services/database/db'
import { planScanReminders } from '@/services/reminders/plan-scan-reminders'
import { fetchScanAdditions, fetchScanLinks } from '@/services/database/transactions-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { addableSpends, addSpends } from './addable-spends'
import { findKnownSpends } from './known-spends'
import { nextReadStart } from './next-read-start'
import { draftFormats } from './draft-formats'
import { settleFormats } from './self-approval'
import { fetchReviewQueue } from './review-queue'
import { SMSPermissionService } from './sms-permission-service'
import { SmsReadError } from './sms-read-error'
import { SmsSyncService } from './sms-sync-service'

export interface ScanResult {
  /** How the read of the phone's messages went. `off`: Rose has no SMS access. */
  inbox: 'read' | 'failed' | 'off'
  /**
   * Whether it added spends without asking, or found payments Rose already had. They are those of LAST_ADDING_SCAN_AT
   * then (fetchScanAdditions, fetchScanLinks).
   */
  hasResult: boolean
}

let running: Promise<ScanResult> | undefined

/**
 * Reads the phone's messages since the last scan, drafts message formats from them, links those of payments Rose
 * already has, and adds the spends it is sure about. The rest waits for review.
 * Runs only when the user asks for it, and never asks for SMS access. A call while a scan runs joins it.
 */
export function scanMessages(): Promise<ScanResult> {
  running ??= runScan().finally(() => {
    running = undefined
  })
  return running
}

async function runScan(): Promise<ScanResult> {
  if (!(await hasSmsAccess())) return { inbox: 'off', hasResult: false }
  let readAt: number
  try {
    readAt = await readNewMessages()
  } catch (error) {
    if (!(error instanceof SmsReadError)) throw error
    console.warn('Reading the phone’s messages failed', error)
    // Access can be taken away between the check and the read.
    return { inbox: (await hasSmsAccess()) ? 'failed' : 'off', hasResult: false }
  }
  // Before the spends are read: so the cards of this scan are read with the new formats, and an Add ties its message to
  // its format.
  await draftNewFormats(readAt)
  // Before addableSpends(): a format that three Adds approved adds its spends from this scan on (#282).
  await settleFormats()
  return { inbox: 'read', hasResult: await addSureSpends() }
}

/**
 * Drafts formats from the stored messages (#281). A new format needs review, so this scan adds nothing because of it.
 * When it fails the scan goes on, and the next one drafts again: the Message formats screen then keeps the time of the
 * last scan that drafted. The log names the kind of error only: an error can quote a message.
 */
async function draftNewFormats(readAt: number): Promise<void> {
  try {
    await draftFormats()
    storage.set(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, readAt)
  } catch (error) {
    console.warn('Drafting message formats failed:', error instanceof Error ? error.name : typeof error)
  }
}

async function hasSmsAccess(): Promise<boolean> {
  return (await SMSPermissionService.checkPermission()).granted
}

function getOneMonthAgoTimestamp(): number {
  const d = new Date()
  d.setMonth(d.getMonth() - 1)
  return d.getTime()
}

/** Stores the messages that arrived since the last scan. Resolves to the time the read ends at. */
async function readNewMessages(): Promise<number> {
  const endTimestamp = Date.now()
  const lastRead = storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)
  const startTimestamp = nextReadStart(lastRead, endTimestamp) ?? getOneMonthAgoTimestamp()
  await SmsSyncService.syncWithQueue({ startTimestamp, endTimestamp })
  // How late this scan is, for the line on its result. A scan cut short goes on as the one that started first. One cut
  // short here, before addSureSpends() writes UNFINISHED_SCAN_AT, is a new scan the next time, and takes the read just
  // written as the one before it: its result has no line. Rare, and it only leaves a line out.
  if (storage.getNumber(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT) === undefined) {
    setOrRemove(MMKV_KEYS.SMS.READ_BEFORE_SCAN_AT, lastRead)
  }
  // Everything Android has stored up to here is in the queue now, reviewed or not.
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, endTimestamp)
  // Home's "Last scan was …" counts its Not nows from the last scan (useScanDue).
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT)
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT)
  // The scan answers a reminder in the shade, and the next ones count from it.
  planScanReminders({ clearShade: true }).catch((error) => console.warn('Scan reminders were not planned', error))
  return endTimestamp
}

function setOrRemove(key: string, value: number | undefined): void {
  if (value === undefined) storage.remove(key)
  else storage.set(key, value)
}

/**
 * Links the queued spends that are certainly in the ledger already (findKnownSpends), and adds those Rose is sure about
 * (addableSpends): all of it in one write, or nothing. What is sure is decided before the first is added, so no spend is
 * filed on the word of another in the same scan, or linked to one of them.
 *
 * A scan cut short goes on as the same scan the next time, so its result has everything the user was not told about,
 * and nothing is added or linked twice: the queue leaves out a message that has its expense already.
 */
async function addSureSpends(): Promise<boolean> {
  const unfinished = storage.getNumber(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  const scanAt = new Date(unfinished ?? newScanTime())

  const queue = await fetchReviewQueue({ exceptScan: scanAt })
  const known = await findKnownSpends(queue, scanAt)
  const knownIds = new Set(known.map(({ spend }) => spend.smsId))
  const toAdd = await addableSpends(queue.filter(({ smsId }) => !knownIds.has(smsId)))

  // What was done before the scan was cut short is news too.
  const hasResult = toAdd.length > 0 || known.length > 0 || (unfinished !== undefined && (await hasResultOf(scanAt)))
  if (hasResult) {
    storage.set(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, scanAt.getTime())
    setOrRemove(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE, storage.getNumber(MMKV_KEYS.SMS.READ_BEFORE_SCAN_AT))
  }
  storage.set(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT, scanAt.getTime())
  await addSpends(toAdd, { at: scanAt, known })
  storage.remove(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  return hasResult
}

async function hasResultOf(scanAt: Date): Promise<boolean> {
  const db = getDrizzleDb()
  return (await fetchScanAdditions(db, scanAt)).length > 0 || (await fetchScanLinks(db, scanAt)).length > 0
}

/** Now, but never the second of the scan before: the database keeps whole seconds, and the clock may be set back. */
function newScanTime(): number {
  return Math.max(Date.now(), (storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT) ?? 0) + 1000)
}
