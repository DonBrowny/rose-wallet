import {
  PATTERN_STATUS,
  SMS_MATCH_STATUS,
  TRANSACTION_TYPE,
  type NewPatternSmsGroup,
  type TransactionType,
} from '@/db/schema'
import {
  getDraftsWithoutMerchantPlace,
  getPatternStatusById,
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
 * pattern that holds it back (#279), else the most alike that reads it, and only those of its own direction. One that no alike pattern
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
  const tried = readRedraftTried()
  for (const draft of await getDraftsWithoutMerchantPlace()) {
    // Drafted again only when messages were linked to it since the last try: each try decrypts all of them.
    if (tried[draft.name] === draft.links) continue
    try {
      const redrafted = redraftPattern(toCandidates(await getSmsOfPattern(draft.id), draft.type))
      if (!redrafted?.template.includes(MERCHANT_PLACEHOLDER)) {
        tried[draft.name] = draft.links
        continue
      }
      // The user may have approved or ignored it meanwhile, with the samples they tagged: those stay.
      if ((await getPatternStatusById(draft.id)) !== PATTERN_STATUS.NeedsReview) continue
      // No await from here to the update, so no review comes in between.
      setPatternSamplesByName(draft.name, redrafted.transactions.slice(0, SAMPLES_PER_PATTERN))
      // The links of its messages were checked against the old template (format-links): they are checked again at the
      // next start. Before the template changes, so a stop in between still has them checked.
      storage.remove(MMKV_KEYS.PATTERNS.LINK_RULES)
      delete tried[draft.name]
      await updateDraftTemplate(draft.id, redrafted.template)
    } catch (error) {
      // One draft that can't be drafted again stays as it is; the scan and the other drafts go on.
      console.warn(`format scan: draft ${draft.id} was not drafted again`, error)
    }
  }
  storage.set(MMKV_KEYS.PATTERNS.REDRAFT_TRIED, JSON.stringify(tried))
}

function readRedraftTried(): Record<string, number> {
  try {
    const stored = JSON.parse(storage.getString(MMKV_KEYS.PATTERNS.REDRAFT_TRIED) ?? '{}')
    return stored && typeof stored === 'object' ? stored : {}
  } catch {
    return {}
  }
}

let running: Promise<{ formatsFound: number }> | undefined

export class PatternDiscoveryService {
  /**
   * Reads the SMS that arrived since the last scan, links each to its pattern, and turns the
   * transactions that match none into needs-review patterns (see draftPatterns).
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

    const unknown = await linkKnownPatterns()
    await redraftStoredDrafts()
    const formatsFound = await storeDrafts(draftPatterns(toCandidates(unknown)))

    storage.set(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, endTimestamp)
    return { formatsFound }
  }
}
