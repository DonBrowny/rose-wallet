import { SMS_MATCH_STATUS } from '@/db/schema'
import { getPatterns } from '@/services/database/patterns-repository'
import {
  areSmsStored,
  freeHeldBackSms,
  getHeldBackSms,
  getUnmatchedSms,
  storeSms,
  updateSmsMatchStatusByIds,
  type QueuedSms,
  type SmsInput,
} from '@/services/database/sms-messages-repository'
import {
  formatQueryOf,
  isFreedFromIgnored,
  toMatchCandidates,
  triageSms,
  type SyncResult,
  type TriageContext,
} from '@/utils/pattern/triage-sms'
import type { SMSMessage } from 'rose-sms-reader'
import { SmsReadError } from './sms-read-error'
import { SMSService, type TransactionSMSResult } from './sms-service'

export type { CandidateSms, ExtractedSms, SyncResult } from '@/utils/pattern/triage-sms'

function queuedSmsToMessage(row: QueuedSms): SMSMessage {
  return { id: String(row.id), body: row.body, address: row.sender, date: row.date, read: true, type: 1 }
}

function messageToInput(sms: SMSMessage): SmsInput {
  return { sender: sms.address, body: sms.body, date: sms.date }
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

  /** Throws an SmsReadError when the read failed, also halfway: the caller must not move its last-read time then. */
  private static async readInbox(options: {
    startTimestamp: number
    endTimestamp: number
  }): Promise<TransactionSMSResult> {
    const result = await SMSService.getTransactionalSMS(options)
    if (!result.success) throw new SmsReadError(result.errors[0] || 'Failed to read SMS messages')
    return result
  }

  /** Triage fresh messages in a range without touching the residual queue. */
  static async sync(options: { startTimestamp: number; endTimestamp: number }): Promise<SyncResult> {
    const readResult = await this.readInbox(options)

    const context = await this.buildContext()
    return triageSms(readResult.sms, context)
  }

  /**
   * Full flow: triage the messages that are not stored yet, persist everything
   * transaction-relevant into the residual queue, then re-triage the whole queue —
   * so newly approved patterns pick up their backlog, newly rejected ones hold
   * theirs back, and unhandled messages survive past the read cursor.
   */
  static async syncWithQueue(options: { startTimestamp: number; endTimestamp: number }): Promise<SyncResult> {
    const readResult = await this.readInbox(options)

    // Reads overlap (nextReadStart), so most of these were read before.
    const isStored = await areSmsStored(readResult.sms.map(messageToInput))
    const context = await this.buildContext()
    const fresh = triageSms(
      readResult.sms.filter((_, index) => !isStored[index]),
      context
    )

    await storeSms(
      [...fresh.extracted, ...fresh.candidates].map(({ sms }) => messageToInput(sms)),
      SMS_MATCH_STATUS.Unmatched
    )
    await storeSms(fresh.heldBack.map(messageToInput), SMS_MATCH_STATUS.FormatIgnored)
    await this.freeHeldBack(context)

    return { ...(await this.triageQueue(context)), totalRead: readResult.sms.length }
  }

  /**
   * Gives the messages back to the queue that an ignored format held back by the old rule and no longer holds back
   * (isFreedFromIgnored, #279), to wait for the user: a scan never adds them itself, since they can be months old
   * (`taken_back`). One write, and it asks the messages what is left: a scan cut short frees the rest the
   * next time, and a second scan finds nothing to free.
   */
  static async freeHeldBack(context?: TriageContext): Promise<number[]> {
    const held = await getHeldBackSms()
    if (held.length === 0) return []
    const formats = context ?? (await this.buildContext())
    const freed = held.filter(({ body }) => isFreedFromIgnored(formatQueryOf(body), formats)).map(({ id }) => id)
    await freeHeldBackSms(freed)
    return freed
  }

  /** Triages stored messages, and changes nothing about them. */
  static async triageStored(rows: readonly QueuedSms[]): Promise<SyncResult> {
    return triageSms(rows.map(queuedSmsToMessage), await this.buildContext())
  }

  /** Triages the stored queue without reading the phone's messages, so it needs no SMS access. */
  static async triageQueue(context?: TriageContext): Promise<SyncResult> {
    const queue = await getUnmatchedSms()
    const result = triageSms(queue.map(queuedSmsToMessage), context ?? (await this.buildContext()))

    const heldBackIds = result.heldBack.map((sms) => Number(sms.id))
    await updateSmsMatchStatusByIds(heldBackIds, SMS_MATCH_STATUS.FormatIgnored)

    // Queue rows that are neither extractable nor candidates anymore are noise —
    // flush them so the queue stays small. Not one the user brought back: it was a spend to them.
    const keptIds = new Set([
      ...heldBackIds,
      ...[...result.extracted, ...result.candidates].map(({ sms }) => Number(sms.id)),
    ])
    const ignoredIds = queue.filter((row) => !keptIds.has(row.id) && !row.takenBack).map((row) => row.id)
    await updateSmsMatchStatusByIds(ignoredIds, SMS_MATCH_STATUS.Ignored)

    return result
  }
}
