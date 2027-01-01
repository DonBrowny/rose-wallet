import * as schema from '@/db/schema'
import { FORMAT_DECIDER, PATTERN_STATUS, patterns, patternSmsGroup, type Pattern } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { SAMPLES_PER_PATTERN } from '@/types/constants'
import { murmurHash32 } from '@/utils/hash/murmur32'
import {
  deletePatternSamplesByName,
  getPatternSamplesByName,
  setPatternSamplesByName,
} from '@/utils/mmkv/pattern-samples'
import { groupByTemplate } from '@/utils/pattern/group-by-template'
import { NORMALIZER_VERSION, normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { and, eq, inArray, lt } from 'drizzle-orm'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import { releaseHeldBack } from '@/services/database/held-back-repository'
import { checkFormatLinksAgain } from './format-links-migration'
import type { Migration } from './migration-runner'

/** Loose enough to accept both the production expo-sqlite instance and an injected test driver. */
export type RecomputeCapableDb = BaseSQLiteDatabase<'sync' | 'async', any, typeof schema>

export interface RecomputeSummary {
  /** Rows whose name/groupingPattern were (re)computed in place — includes no-op restamps. */
  recomputed: number
  merged: number
  deleted: number
  stampedOnly: number
}

/** A format as it is during the sweep: its row as stored, with the merges of this sweep folded in. */
export type FormatState = Pick<
  Pattern,
  | 'id'
  | 'name'
  | 'status'
  | 'decidedBy'
  | 'extractionPattern'
  | 'type'
  | 'isActive'
  | 'sender'
  | 'usageCount'
  | 'lastUsedAt'
  | 'createdAt'
  | 'updatedAt'
>

function stateOf(row: Pattern): FormatState {
  const { id, name, status, decidedBy, extractionPattern, type, isActive, sender, usageCount, lastUsedAt } = row
  const { createdAt, updatedAt } = row
  return {
    id,
    name,
    status,
    decidedBy,
    extractionPattern,
    type,
    isActive,
    sender,
    usageCount,
    lastUsedAt,
    createdAt,
    updatedAt,
  }
}

// Approved beats ignored whatever the dates: an ignored format that wins holds back every later payment of the
// wording, and losing spends without a word is worse than showing messages in the review (#273). Both beat a draft.
const RANK: Record<Pattern['status'], number> = {
  [PATTERN_STATUS.Approved]: 2,
  [PATTERN_STATUS.Rejected]: 1,
  [PATTERN_STATUS.NeedsReview]: 0,
}

/**
 * Which of two formats that became one keeps its status, template and examples: one in use beats one that is
 * ignored, and either beats one that needs review, whichever is newer; between two of a kind the user's decision beats
 * Rose's (#282), then the later `updatedAt` wins, and on a tie `holder`, the one that has the name already.
 */
export function winningFormat<T extends Pick<Pattern, 'status' | 'updatedAt'> & Partial<Pick<Pattern, 'decidedBy'>>>(
  holder: T,
  other: T
): T {
  if (RANK[holder.status] !== RANK[other.status]) return RANK[holder.status] > RANK[other.status] ? holder : other
  // Of two of a kind, the user's decision beats Rose's (#282): a format Rose approved never replaces one the user taught.
  const byUser = (format: T) => format.decidedBy === FORMAT_DECIDER.User
  if (byUser(holder) !== byUser(other)) return byUser(holder) ? holder : other
  return other.updatedAt.getTime() > holder.updatedAt.getTime() ? other : holder
}

function earlier(a: Date, b: Date): Date {
  return a.getTime() <= b.getTime() ? a : b
}

function later(a: Date | null, b: Date | null): Date | null {
  if (!a || !b) return a ?? b
  return a.getTime() >= b.getTime() ? a : b
}

/** Null when every body normalizes to '' (corrupt/empty MMKV entries) — nothing usable to recompute from. */
function pickMajorityTemplate(bodies: string[]): string | null {
  const groups = groupByTemplate(
    bodies.map((body) => ({ body })),
    (item) => normalizeSMSTemplate(item.body)
  )
  if (groups.length === 0) return null
  const [winner] = [...groups].sort((a, b) => b.items.length - a.items.length)
  return winner.groupingPattern
}

/**
 * Recomputes grouping patterns for rows stamped with a stale normalizerVersion, so a
 * normalizer rule change never orphans patterns, MMKV samples, or resurfaces rejected
 * SMS. See docs/NORMALIZER_VERSIONING.md for the full algorithm and rationale.
 *
 * Each format is one transaction whose writes are all made before its first await: Expo's driver commits a
 * transaction once its callback returns, so that is what keeps a merge whole when the app is killed. Samples are
 * written before it and old keys deleted after it, so a sweep cut short anywhere ends the same when it runs again.
 * `updatedAt` is when the user reviewed the format (`countReviewedFormats()`), so the sweep never sets it to now.
 */
export async function recomputeStaleGroupingPatterns(db: RecomputeCapableDb): Promise<RecomputeSummary> {
  const summary: RecomputeSummary = { recomputed: 0, merged: 0, deleted: 0, stampedOnly: 0 }

  const allRows: Pattern[] = await db.select().from(patterns)
  const staleIds = allRows.filter((row) => row.normalizerVersion < NORMALIZER_VERSION).map((row) => row.id)
  if (staleIds.length === 0) return summary
  // Formats grouped again are compared again: their messages' links are checked again at the next start.
  checkFormatLinksAgain()

  const byId = new Map<number, FormatState>(allRows.map((row) => [row.id, stateOf(row)]))
  const idByName = new Map<string, number>(allRows.map((row) => [row.name, row.id]))

  let releasesHeldBack = false
  for (const id of staleIds) {
    const format = byId.get(id)
    if (!format) continue // merged into another format earlier in this sweep

    const samples = getPatternSamplesByName(format.name)
    const newTemplate = samples.length > 0 ? pickMajorityTemplate(samples.map((s) => s.body)) : null

    if (!newTemplate) {
      // Either no samples, or every sample body normalized to '' (corrupt/empty
      // entries) — nothing usable to recompute from either way.
      if (format.status === PATTERN_STATUS.NeedsReview) {
        await db.transaction((tx) =>
          Promise.all([
            tx.delete(patternSmsGroup).where(eq(patternSmsGroup.patternId, id)).run(),
            tx.delete(patterns).where(eq(patterns.id, id)).run(),
          ])
        )
        byId.delete(id)
        idByName.delete(format.name)
        summary.deleted += 1
      } else {
        await db.update(patterns).set({ normalizerVersion: NORMALIZER_VERSION }).where(eq(patterns.id, id))
        console.warn(
          `normalizer-recompute: pattern ${id} (${format.status}) has no usable samples — stamped without recompute`
        )
        summary.stampedOnly += 1
      }
      continue
    }

    const newName = murmurHash32(newTemplate)
    const holderId = idByName.get(newName)
    const holder = holderId === undefined ? undefined : byId.get(holderId)

    if (!holder || holder.id === id) {
      // Rename in place — a no-op restamp when newName already equals the format's name.
      const renamed = newName !== format.name
      if (renamed) setPatternSamplesByName(newName, samples.slice(0, SAMPLES_PER_PATTERN))
      await db
        .update(patterns)
        .set({ name: newName, groupingPattern: newTemplate, normalizerVersion: NORMALIZER_VERSION })
        .where(eq(patterns.id, id))
      if (renamed) {
        deletePatternSamplesByName(format.name)
        idByName.delete(format.name)
        idByName.set(newName, id)
        byId.set(id, { ...format, name: newName })
      }
      summary.recomputed += 1
      continue
    }

    // Collision — two formats now normalize identically. `format` goes into `holder`'s row, which keeps its id and
    // name; the status, template and examples are the winner's.
    const winner = winningFormat(holder, format)
    const merged: FormatState = {
      ...holder,
      status: winner.status,
      // Who decided goes with the status (#282).
      decidedBy: winner.decidedBy,
      extractionPattern: winner.extractionPattern,
      type: winner.type,
      isActive: winner.isActive,
      sender: winner.sender,
      updatedAt: winner.updatedAt,
      usageCount: holder.usageCount + format.usageCount,
      lastUsedAt: later(holder.lastUsedAt, format.lastUsedAt),
      createdAt: earlier(holder.createdAt, format.createdAt),
    }

    const wasIgnored = [holder, format].some((side) => side.status === PATTERN_STATUS.Rejected)
    releasesHeldBack ||= wasIgnored && merged.status !== PATTERN_STATUS.Rejected

    const holderSamples = getPatternSamplesByName(newName)
    const [winnerSamples, loserSamples] = winner === format ? [samples, holderSamples] : [holderSamples, samples]
    // The examples are the winner's; only a winner without any keeps the other's, so that it can still be reviewed.
    setPatternSamplesByName(
      newName,
      (winnerSamples.length > 0 ? winnerSamples : loserSamples).slice(0, SAMPLES_PER_PATTERN)
    )

    await db.transaction((tx) =>
      Promise.all([
        tx
          .update(patterns)
          .set({
            status: merged.status,
            decidedBy: merged.decidedBy,
            extractionPattern: merged.extractionPattern,
            type: merged.type,
            isActive: merged.isActive,
            sender: merged.sender,
            usageCount: merged.usageCount,
            lastUsedAt: merged.lastUsedAt,
            createdAt: merged.createdAt,
            updatedAt: merged.updatedAt,
            groupingPattern: newTemplate,
            normalizerVersion: NORMALIZER_VERSION,
          })
          .where(eq(patterns.id, holder.id))
          .run(),
        // A message linked to both stays linked once, to the holder.
        tx
          .delete(patternSmsGroup)
          .where(
            and(
              eq(patternSmsGroup.patternId, id),
              inArray(
                patternSmsGroup.smsId,
                tx
                  .select({ smsId: patternSmsGroup.smsId })
                  .from(patternSmsGroup)
                  .where(eq(patternSmsGroup.patternId, holder.id))
              )
            )
          )
          .run(),
        tx.update(patternSmsGroup).set({ patternId: holder.id }).where(eq(patternSmsGroup.patternId, id)).run(),
        tx.delete(patterns).where(eq(patterns.id, id)).run(),
      ])
    )

    if (format.name !== newName) deletePatternSamplesByName(format.name)
    byId.delete(id)
    idByName.delete(format.name)
    byId.set(holder.id, merged)
    summary.merged += 1
    console.warn(`normalizer-recompute: merged pattern ${id} into ${holder.id} (status=${merged.status})`)
  }

  // Messages held back by an ignored format that is now in use or a draft return, once every format has its new
  // grouping, unless a format that is still ignored holds them back (releaseHeldBack, #279). A stop before that leaves
  // them to the next scan.
  if (releasesHeldBack) await releaseHeldBack(db)
  return summary
}

async function hasStaleGroupingPatterns(db: RecomputeCapableDb): Promise<boolean> {
  const stale = await db
    .select({ id: patterns.id })
    .from(patterns)
    .where(lt(patterns.normalizerVersion, NORMALIZER_VERSION))
    .limit(1)
  return stale.length > 0
}

export const normalizerRecomputeMigration: Migration = {
  id: 'normalizer-recompute',
  name: 'Normalizer grouping pattern recompute',
  shouldRun: () => hasStaleGroupingPatterns(getDrizzleDb()),
  run: async () => {
    const summary = await recomputeStaleGroupingPatterns(getDrizzleDb())
    console.warn(
      `normalizer-recompute: recomputed=${summary.recomputed} merged=${summary.merged} deleted=${summary.deleted} stampedOnly=${summary.stampedOnly}`
    )
  },
}
