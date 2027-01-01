import { PATTERN_STATUS, patterns, SMS_MATCH_STATUS, smsMessages, TRANSACTION_TYPE } from '@/db/schema'
import { checkFormatLinksAgain, FORMAT_LINK_RULES } from '@/services/migrations/format-links-migration'
import type { RecomputeCapableDb } from '@/services/migrations/normalizer-recompute-migration'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { storage } from '@/utils/mmkv/storage'
import { formatQueryOf, heldBackFate, toMatchCandidates } from '@/utils/pattern/triage-sms'
import { eq, inArray } from 'drizzle-orm'

/**
 * The version of the rules a held-back message is judged by (heldBackFate). Raise it when they change in a way that
 * FORMAT_LINK_RULES does not follow, so that an update checks the held-back messages again with unchanged formats.
 */
export const HELD_BACK_RULES = 1

/**
 * What the held-back messages were last checked against: the rules (HELD_BACK_RULES, and FORMAT_LINK_RULES, raised
 * when the direction of a message or the choice of findFormat() changes), and every format's id, status, direction
 * and texts.
 */
export function formatsPrint(
  rows: (typeof patterns.$inferSelect)[],
  rules = `${HELD_BACK_RULES}.${FORMAT_LINK_RULES}`
): string {
  const parts = rows.map((row) =>
    [row.id, row.status, row.isActive, row.type, row.groupingPattern, row.extractionPattern].join('\u0001')
  )
  return murmurHash32([`rules ${rules}`, ...parts.sort()].join('\u0002'))
}

/**
 * Has the next releaseHeldBack() read the held-back messages again, whatever the formats are: for a change that can
 * come back to formats as they were at the last check (a status that is changed and then undone), while triage held
 * back messages in between.
 */
export function forgetHeldBackCheck(): void {
  storage.remove(MMKV_KEYS.PATTERNS.HELD_BACK_CHECKED)
}

/**
 * Gives messages held back with an ignored format (`format-ignored`) back to the queue when they no longer stay held
 * back (heldBackFate, #279). The one place that gives held-back messages back: a scan, a format that leaves Ignored,
 * a format that turns or merges.
 *
 * One that no ignored format is alike to any more returns as it was before: its format was brought back. A spend that
 * the rule of today frees from a format that is still ignored waits for the user (`taken_back`): it can be months old,
 * so a scan never adds it itself; so does one whose direction is unknown. Money in is only unmatched: the review never shows it, and `taken_back` would make
 * its reference the user's.
 * The links of what returns are checked again at the next start (checkFormatLinksAgain), before the write.
 * It asks the data what is left, so a stop halfway finishes at the next call. It is skipped while the formats are
 * as they were at the last call that finished: what stays held back then stays held back.
 */
export async function releaseHeldBack(db: RecomputeCapableDb): Promise<number[]> {
  const formats = await db.select().from(patterns)
  const print = formatsPrint(formats)
  if (storage.getString(MMKV_KEYS.PATTERNS.HELD_BACK_CHECKED) === print) return []

  const context = {
    activeCandidates: toMatchCandidates(
      formats.filter(({ status, isActive }) => status !== PATTERN_STATUS.Rejected && isActive)
    ),
    rejectedCandidates: toMatchCandidates(formats.filter(({ status }) => status === PATTERN_STATUS.Rejected)),
  }
  const held = await db
    .select({ id: smsMessages.id, body: smsMessages.body })
    .from(smsMessages)
    .where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.FormatIgnored))

  const freedSpends: number[] = []
  const others: number[] = []
  for (const { id, body } of held) {
    const text = tryDecryptText(body)
    if (text === null) continue
    const query = formatQueryOf(text)
    const fate = heldBackFate(query, context)
    if (fate === 'held') continue
    ;(fate === 'freed' && query.direction !== TRANSACTION_TYPE.Credit ? freedSpends : others).push(id)
  }

  if (freedSpends.length + others.length > 0) checkFormatLinksAgain()
  if (freedSpends.length > 0) {
    await db
      .update(smsMessages)
      .set({ matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: true })
      .where(inArray(smsMessages.id, freedSpends))
  }
  if (others.length > 0) {
    await db.update(smsMessages).set({ matchStatus: SMS_MATCH_STATUS.Unmatched }).where(inArray(smsMessages.id, others))
  }
  storage.set(MMKV_KEYS.PATTERNS.HELD_BACK_CHECKED, print)
  return [...freedSpends, ...others]
}
