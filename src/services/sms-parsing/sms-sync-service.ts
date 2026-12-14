import { SMS_MATCH_STATUS } from '@/db/schema'
import { getPatterns } from '@/services/database/patterns-repository'
import {
  enqueueUnmatchedSms,
  getUnmatchedSms,
  updateSmsMatchStatusByIds,
  type QueuedSms,
} from '@/services/database/sms-messages-repository'
import { toMatchCandidates, triageSms, type SyncResult, type TriageContext } from '@/utils/pattern/triage-sms'
import type { SMSMessage } from 'rose-sms-reader'
import { SMSService } from './sms-service'

export type { CandidateSms, ExtractedSms, SyncResult } from '@/utils/pattern/triage-sms'

function queuedSmsToMessage(row: QueuedSms): SMSMessage {
  return { id: String(row.id), body: row.body, address: row.sender, date: row.date, read: true, type: 1 }
}

/**
 * The hot path: read SMS in a time range, match each against known patterns once,
 * extract deterministically, and triage the rest with the rule-based candidate filter.
 */
export class SmsSyncService {
  private static async buildContext(): Promise<TriageContext> {
    const { active, rejected } = await getPatterns()

    return {
      activeCandidates: toMatchCandidates(active),
      rejectedCandidates: toMatchCandidates(rejected),
    }
  }

  /** Triage fresh messages in a range without touching the residual queue. */
  static async sync(options: { startTimestamp: number; endTimestamp: number }): Promise<SyncResult> {
    const readResult = await SMSService.getTransactionalSMS(options)
    if (!readResult.success) {
      throw new Error(readResult.errors[0] || 'Failed to read SMS messages')
    }

    const context = await this.buildContext()
    return triageSms(readResult.sms, context)
  }

  /**
   * Full flow: triage fresh messages, persist everything transaction-relevant into
   * the residual queue (content-hash deduped), then re-triage the whole queue —
   * so newly approved patterns pick up their backlog, newly rejected ones flush
   * theirs, and unhandled messages survive past the read cursor.
   */
  static async syncWithQueue(options: { startTimestamp: number; endTimestamp: number }): Promise<SyncResult> {
    const readResult = await SMSService.getTransactionalSMS(options)
    if (!readResult.success) {
      throw new Error(readResult.errors[0] || 'Failed to read SMS messages')
    }

    const context = await this.buildContext()
    const fresh = triageSms(readResult.sms, context)

    await enqueueUnmatchedSms(
      [...fresh.extracted.map((e) => e.sms), ...fresh.candidates.map((c) => c.sms)].map((sms) => ({
        sender: sms.address,
        body: sms.body,
        date: sms.date,
      }))
    )

    const queue = await getUnmatchedSms()
    const result = triageSms(queue.map(queuedSmsToMessage), context)

    // Queue rows that are neither extractable nor candidates anymore (e.g. their
    // pattern was rejected) are noise — flush them so the queue stays small.
    const liveIds = new Set([...result.extracted.map((e) => e.sms.id), ...result.candidates.map((c) => c.sms.id)])
    const ignoredIds = queue.filter((row) => !liveIds.has(String(row.id))).map((row) => row.id)
    await updateSmsMatchStatusByIds(ignoredIds, SMS_MATCH_STATUS.Ignored)

    return { ...result, totalRead: fresh.totalRead }
  }
}
