import { upsertPatternsByGrouping } from '@/services/database/patterns-repository'
import { SAMPLES_PER_PATTERN } from '@/types/constants'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { draftPatterns } from './draft-patterns'
import { SMSReaderService } from './sms-reader-service'
import { SmsSyncService } from './sms-sync-service'

/**
 * Batch discovery: turn unmatched transaction-candidates into needs-review
 * pattern drafts (see draftPatterns) and store them with their samples.
 */
export class PatternDiscoveryService {
  static async discoverFromLastNDays(days: number): Promise<{ patternsFound: number }> {
    const range = SMSReaderService.createLastNDaysRange(days)
    // Queue-backed sync: candidates include the durable backlog, not just this window.
    const { candidates } = await SmsSyncService.syncWithQueue(range)

    const drafts = draftPatterns(candidates)
    await upsertPatternsByGrouping(drafts)
    for (const draft of drafts) {
      setPatternSamplesByName(murmurHash32(draft.groupingTemplate), draft.transactions.slice(0, SAMPLES_PER_PATTERN))
    }

    return { patternsFound: drafts.length }
  }
}
