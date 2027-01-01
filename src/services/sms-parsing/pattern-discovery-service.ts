import { getPatterns } from '@/services/database/patterns-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { draftFormats } from './draft-formats'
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
