import { SMS_MATCH_STATUS, TRANSACTION_TYPE, type NewPatternSmsGroup, type TransactionType } from '@/db/schema'
import {
  getDraftsWithoutMerchantPlace,
  getPatterns,
  insertNewPatterns,
  insertPatternSmsLinks,
  updateDraftTemplate,
} from '@/services/database/patterns-repository'
import { getSmsOfPattern, getUnlinkedSms, type QueuedSms } from '@/services/database/sms-messages-repository'
import { SAMPLES_PER_PATTERN } from '@/types/constants'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { DistinctPattern } from '@/types/sms/transaction'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { MERCHANT_PLACEHOLDER } from '@/utils/pattern/placeholders'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { storage } from '@/utils/mmkv/storage'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { findFormat, formatQueryOf, toMatchCandidates, type CandidateSms } from '@/utils/pattern/triage-sms'
import { draftPatterns, redraftPattern } from './draft-patterns'
import { nextReadStart } from './next-read-start'
import { SMSReaderService } from './sms-reader-service'
import { SmsSyncService } from './sms-sync-service'

const FIRST_SCAN_DAYS = 60

/** Where a scan starts: some days before the last one, or 60 days back for the first. */
async function scanStart(now: number): Promise<number> {
  const lastScan = nextReadStart(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT), now)
  if (lastScan !== undefined) return lastScan

  // Patterns found before scans had a time: SMS review has stored every message up to its own cursor.
  const { active, rejected } = await getPatterns()
  const lastRead = nextReadStart(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT), now)
  if (lastRead !== undefined && active.length + rejected.length > 0) return lastRead

  return SMSReaderService.createLastNDaysRange(FIRST_SCAN_DAYS).startTimestamp
}

/**
 * Links every stored SMS without a pattern to its known one, by the choice triage makes (findFormat): a rejected
 * pattern first, then the most alike that reads it, and only those of its own direction. One that no alike pattern
 * reads goes to the most alike, and no draft is made of it (#276). Returns the SMS that match none.
 */
async function linkKnownPatterns(): Promise<QueuedSms[]> {
  const { active, rejected } = await getPatterns()
  const context = { activeCandidates: toMatchCandidates(active), rejectedCandidates: toMatchCandidates(rejected) }

  const links: NewPatternSmsGroup[] = []
  const unknown: QueuedSms[] = []
  for (const sms of await getUnlinkedSms()) {
    const match = findFormat(formatQueryOf(sms.body), context)
    if (match) links.push({ patternId: match.value.id, smsId: sms.id, confidence: match.score })
    else unknown.push(sms)
  }
  await insertPatternSmsLinks(links)
  return unknown
}

/**
 * The SMS to draft patterns from: transactions, already saved as an expense or not, but none the user skipped. With a
 * type, only those of that direction.
 */
function toCandidates(unknown: readonly QueuedSms[], type?: TransactionType): CandidateSms[] {
  return unknown.flatMap(({ id, sender, body, date, matchStatus }): CandidateSms[] => {
    if (matchStatus !== SMS_MATCH_STATUS.Unmatched && matchStatus !== SMS_MATCH_STATUS.Matched) return []
    const direction = isTransactionCandidate(body)
    if (!direction || (type && direction !== type)) return []
    const sms = { id: String(id), body, address: sender, date, read: true, type: 1 }
    return [{ sms, normalized: normalizeSMSTemplate(body), type: direction }]
  })
}

/**
 * Stores the drafts that are new, with their samples and their messages. Returns how many formats of spends there
 * were: a format of money in is kept, and not offered (fetchMessageFormats).
 */
async function storeDrafts(drafts: DistinctPattern[]): Promise<number> {
  const inserted = await insertNewPatterns(drafts)
  const idByName = new Map(inserted.map(({ id, name }) => [name, id]))

  const links: NewPatternSmsGroup[] = []
  let spendFormats = 0
  for (const draft of drafts) {
    const name = murmurHash32(draft.groupingTemplate)
    const patternId = idByName.get(name)
    if (patternId === undefined) continue
    if (draft.patternType === TRANSACTION_TYPE.Debit) spendFormats += 1
    setPatternSamplesByName(name, draft.transactions.slice(0, SAMPLES_PER_PATTERN))
    links.push(...draft.transactions.map(({ smsId }) => ({ patternId, smsId })))
  }
  await insertPatternSmsLinks(links)
  return spendFormats
}

/**
 * A stored draft without a place for the merchant is drafted again from its messages, while it still needs review
 * (#277): until now a scan never changed a stored format, so an old draft kept one shop's name as fixed text for good.
 * Its row, its links and its status stay; only a new template with a place for the merchant replaces the old one, with
 * its samples. The samples are written first: a scan stopped in between drafts it again the next time.
 */
async function redraftStoredDrafts(): Promise<void> {
  for (const draft of await getDraftsWithoutMerchantPlace()) {
    const redrafted = redraftPattern(toCandidates(await getSmsOfPattern(draft.id), draft.type))
    if (!redrafted?.template.includes(MERCHANT_PLACEHOLDER)) continue
    setPatternSamplesByName(draft.name, redrafted.transactions.slice(0, SAMPLES_PER_PATTERN))
    await updateDraftTemplate(draft.id, redrafted.template)
  }
}

/** The drafting under way, or the last one: each call waits for the one before it (draftFormats). */
let drafting: Promise<unknown> = Promise.resolve()

/**
 * Links every stored message without a format to its known one, drafts a stored draft again when it has no place for
 * the merchant, and turns the transactions that match none into formats that need review. It reads no inbox: it works
 * on the messages a scan stored (#281). Scan SMS and the scan on Message formats both call it, one after the other and
 * never at the same time, so no message is linked twice. Resolves to how many formats of spends it found.
 */
export function draftFormats(): Promise<{ formatsFound: number }> {
  const run = drafting.then(draftStoredMessages, draftStoredMessages)
  drafting = run.catch(() => undefined)
  return run
}

async function draftStoredMessages(): Promise<{ formatsFound: number }> {
  const unknown = await linkKnownPatterns()
  await redraftStoredDrafts()
  return { formatsFound: await storeDrafts(draftPatterns(toCandidates(unknown))) }
}

let running: Promise<{ formatsFound: number }> | undefined

export class PatternDiscoveryService {
  /**
   * Reads the SMS that arrived since the last scan, links each to its pattern, and turns the
   * transactions that match none into needs-review patterns (draftFormats).
   * A pattern that exists already is never changed, but for a draft without a place for the merchant, which is drafted
   * again while it needs review (redraftStoredDrafts). A call while a scan runs joins that scan.
   */
  static scan(): Promise<{ formatsFound: number }> {
    running ??= this.runScan().finally(() => {
      running = undefined
    })
    return running
  }

  private static async runScan(): Promise<{ formatsFound: number }> {
    const endTimestamp = Date.now()
    await SmsSyncService.syncWithQueue({ startTimestamp: await scanStart(endTimestamp), endTimestamp })

    const result = await draftFormats()

    storage.set(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, endTimestamp)
    return result
  }
}
