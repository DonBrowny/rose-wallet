import { PATTERN_STATUS, SMS_MATCH_STATUS } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { ensurePatternSmsLinks, getPatterns } from '@/services/database/patterns-repository'
import { getTakenBackSms, updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { fetchScanAdditions, insertTransactions } from '@/services/database/transactions-repository'
import { smsRow, type SmsTransaction } from '@/services/transaction-ingest/save-sms-transaction'
import { withoutPossibleDuplicates, type SureSms } from '@/services/transaction-ingest/without-possible-duplicates'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReviewTxn } from '@/types/sms-parsing'
import { storage } from '@/utils/mmkv/storage'
import { isCompletedSpend } from '@/utils/pattern/is-transaction-candidate'
import { nextReadStart } from './next-read-start'
import { fetchReviewQueue, spendsIn, type QueuedSpend } from './review-queue'
import { SMSPermissionService } from './sms-permission-service'
import { SmsReadError } from './sms-read-error'
import { SmsSyncService } from './sms-sync-service'

export interface ScanResult {
  /** How the read of the phone's messages went. `off`: Rose has no SMS access. */
  inbox: 'read' | 'failed' | 'off'
  /** Whether it added spends without asking. They are those of LAST_ADDING_SCAN_AT then (fetchScanAdditions). */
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

// Bound parameters per insert stay well under SQLite's limit
const INSERT_CHUNK = 50

/**
 * Adds the queued spends Rose is sure about, the oldest first: of two that may be one, the later one is asked about.
 * What is sure is decided before the first is added, so no spend is filed on the word of another in the same scan.
 *
 * An addition is one new row and nothing else: no name, merchant or category. So deleting it takes everything back.
 * A scan cut short goes on as the same scan the next time, so its result has every spend the user was not told about,
 * and none is added twice: the queue leaves out one that has its expense already.
 */
async function addSureSpends(): Promise<boolean> {
  const db = getDrizzleDb()
  const unfinished = storage.getNumber(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  const scanAt = new Date(unfinished ?? newScanTime())

  const queue = await fetchReviewQueue({ exceptScan: scanAt })
  const approved = await approvedFormatIds()
  const takenBack = await getTakenBackSms(db)
  const takenBackIds = new Set(takenBack.map(({ id }) => id))
  const sure = queue
    .reverse()
    .filter((spend) => isSettled(spend, approved) && !takenBackIds.has(spend.smsId))
    .flatMap(({ sure, ...spend }) => (sure ? { spend, sure, sms: toSms(spend) } : []))
  const toAdd = await withoutPossibleDuplicates(
    db,
    sure,
    spendsIn(await SmsSyncService.triageStored(takenBack)).map(toSms)
  )

  // What was added before the scan was cut short is news too.
  const hasAdded = toAdd.length > 0 || (unfinished !== undefined && (await fetchScanAdditions(db, scanAt)).length > 0)
  if (hasAdded) storage.set(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, scanAt.getTime())
  storage.set(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT, scanAt.getTime())
  for (let start = 0; start < toAdd.length; start += INSERT_CHUNK) {
    await addSpends(toAdd.slice(start, start + INSERT_CHUNK), scanAt)
  }
  storage.remove(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)
  return hasAdded
}

/** Now, but never the second of the scan before: the database keeps whole seconds, and the clock may be set back. */
function newScanTime(): number {
  return Math.max(Date.now(), (storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT) ?? 0) + 1000)
}

async function approvedFormatIds(): Promise<Set<number>> {
  const { active } = await getPatterns()
  return new Set(active.filter(({ status }) => status === PATTERN_STATUS.Approved).map(({ id }) => id))
}

/**
 * The user approved its format, and the message says that the money is spent. A message is matched with a format by how
 * alike they are, and every format counts as money out: a payment that came back, is on hold or failed can pass for one.
 */
function isSettled({ patternId, body, merchantRaw }: QueuedSpend, approved: ReadonlySet<number>): boolean {
  return patternId !== undefined && approved.has(patternId) && isCompletedSpend(body, merchantRaw)
}

function toSms(spend: ReviewTxn): SmsTransaction {
  return {
    smsId: spend.smsId,
    occurredAt: new Date(spend.date),
    sender: spend.sender,
    body: spend.body,
    amount: spend.amount,
    type: spend.type,
    merchantName: spend.merchantRaw,
  }
}

async function addSpends(spends: readonly (SureSms & { spend: ReviewTxn })[], scanAt: Date): Promise<void> {
  await insertTransactions(
    getDrizzleDb(),
    spends.map(({ sms, sure: { merchantId, categoryId } }) => ({
      ...smsRow(sms, { merchantId, categoryId }),
      addedByScanAt: scanAt,
    }))
  )
  await updateSmsMatchStatusByIds(
    spends.map(({ sms }) => sms.smsId),
    SMS_MATCH_STATUS.Matched
  )
  await ensurePatternSmsLinks(
    spends.flatMap(({ spend: { patternId, smsId } }) => (patternId === undefined ? [] : { patternId, smsId }))
  )
}
