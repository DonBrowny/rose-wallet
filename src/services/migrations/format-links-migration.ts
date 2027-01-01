import { PATTERN_STATUS, patterns, patternSmsGroup, smsMessages } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { readWithTemplate } from '@/utils/pattern/extract-with-template'
import {
  findFormat,
  formatQueryOf,
  isFreedFromIgnored,
  toMatchCandidates,
  type TriagePattern,
} from '@/utils/pattern/triage-sms'
import { eq, inArray } from 'drizzle-orm'
import type { Migration } from './migration-runner'
import type { RecomputeCapableDb } from './normalizer-recompute-migration'

/**
 * The version of the rules a message is linked to its format by. Raise it when they change (the direction of a message
 * or of a format, or the choice of findFormat()), so that the links made by the old rules are checked again.
 */
export const FORMAT_LINK_RULES = 2

export interface StoredLink {
  id: number
  smsId: number
  body: string
  format: Pick<TriagePattern, 'id' | 'type' | 'extractionPattern'> & { inUse: boolean }
}

/** What becomes of a wrong link: it moves to another format, or goes (`patternId` null) so a scan can draft one. */
export interface LinkRepair {
  linkId: number
  patternId: number | null
  confidence: number
}

/** The stored links, with the message's text and its format. A message that can't be decrypted is left as it is. */
async function storedLinks(db: RecomputeCapableDb): Promise<StoredLink[]> {
  const rows = await db
    .select({
      id: patternSmsGroup.id,
      smsId: patternSmsGroup.smsId,
      body: smsMessages.body,
      patternId: patterns.id,
      type: patterns.type,
      status: patterns.status,
      isActive: patterns.isActive,
      extractionPattern: patterns.extractionPattern,
    })
    .from(patternSmsGroup)
    .innerJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .innerJoin(patterns, eq(patterns.id, patternSmsGroup.patternId))
  return rows.flatMap(({ id, smsId, body, patternId, type, status, isActive, extractionPattern }) => {
    const text = tryDecryptText(body)
    if (text === null) return []
    const inUse = status !== PATTERN_STATUS.Rejected && isActive
    return [{ id, smsId, body: text, format: { id: patternId, type, extractionPattern, inUse } }]
  })
}

function reads(template: string, body: string): boolean {
  return !!readWithTemplate(template, body)?.values.amount
}

/**
 * The links that the rules of today would not make, and what each becomes (#276). A link is wrong when the message
 * says the other direction than its format: before #270 one format could hold a bank's spends and its money in, and
 * turning the format kept both. It is wrong too when its format is in use and can't read the message, while another
 * one in use that findFormat() picks reads it. A wrong link goes to what findFormat() picks, as a scan would link it,
 * or, when no format of its direction is alike, it goes, and the next scan for formats drafts one of the message.
 * A link to an ignored format is wrong when that format no longer holds its message back and the message returns to
 * the queue (isFreedFromIgnored, #279): it goes where findFormat() gives it. One that stays held back keeps its link,
 * so held-back messages and the links of ignored formats agree.
 */
export function linkRepairs(
  links: readonly StoredLink[],
  formats: { active: TriagePattern[]; rejected: TriagePattern[] }
): LinkRepair[] {
  const context = {
    activeCandidates: toMatchCandidates(formats.active),
    rejectedCandidates: toMatchCandidates(formats.rejected),
  }
  return links.flatMap(({ id, body, format }): LinkRepair[] => {
    const query = formatQueryOf(body)
    const otherDirection = query.direction !== null && query.direction !== format.type
    if (!otherDirection && !format.inUse) {
      if (!isFreedFromIgnored(query, context)) return []
      const choice = findFormat(query, context)
      return [{ linkId: id, patternId: choice?.value.id ?? null, confidence: choice?.score ?? 1 }]
    }
    if (!otherDirection && reads(format.extractionPattern, body)) return []

    const choice = findFormat(query, context)
    if (otherDirection) return [{ linkId: id, patternId: choice?.value.id ?? null, confidence: choice?.score ?? 1 }]
    if (!choice?.reading || choice.value.id === format.id) return []
    return [{ linkId: id, patternId: choice.value.id, confidence: choice.score }]
  })
}

/** Every stored format, in use or ignored, as triage meets them (getPatterns). */
async function knownFormats(db: RecomputeCapableDb) {
  const rows = await db.select().from(patterns)
  return {
    active: rows.filter(({ status, isActive }) => status !== PATTERN_STATUS.Rejected && isActive),
    rejected: rows.filter(({ status }) => status === PATTERN_STATUS.Rejected),
  }
}

/**
 * Moves each wrong link (linkRepairs) to its format, or removes it. One write for each, so a stop halfway leaves
 * some links to repair, which the next start finds: the version is saved only when every link is right.
 */
export async function repairFormatLinks(db: RecomputeCapableDb): Promise<LinkRepair[]> {
  const repairs = linkRepairs(await storedLinks(db), await knownFormats(db))
  const gone = repairs.filter(({ patternId }) => patternId === null).map(({ linkId }) => linkId)
  if (gone.length > 0) await db.delete(patternSmsGroup).where(inArray(patternSmsGroup.id, gone))
  for (const { linkId, patternId, confidence } of repairs) {
    if (patternId === null) continue
    await db.update(patternSmsGroup).set({ patternId, confidence }).where(eq(patternSmsGroup.id, linkId))
  }
  storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, FORMAT_LINK_RULES)
  return repairs
}

/**
 * Has the link repair run again at the next start: for a change to the stored formats that can make their links wrong
 * (a format turned to the other direction, formats grouped again by a new normalizer). Before the formats change, so a
 * stop right after the change still repairs.
 */
export function checkFormatLinksAgain(): void {
  storage.remove(MMKV_KEYS.PATTERNS.LINK_RULES)
}

export const formatLinksMigration: Migration = {
  id: 'format-links',
  name: 'Messages linked to the format that reads them',
  // Checking a link needs its message decrypted: too slow for every start. So the rules' version says when to.
  shouldRun: () => storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES) !== FORMAT_LINK_RULES,
  run: async () => {
    await repairFormatLinks(getDrizzleDb())
  },
}
