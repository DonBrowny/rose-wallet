import {
  FORMAT_DECIDER,
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  type NewPatternSmsGroup,
  type FormatDecider,
  type Pattern,
  type PatternStatus,
} from '@/db/schema'
import type { DistinctPattern } from '@/types/sms/transaction'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { NORMALIZER_VERSION } from '@/utils/pattern/normalize-sms-template'
import { MERCHANT_PLACEHOLDER } from '@/utils/pattern/placeholders'
import { and, count, eq, gte, inArray, ne, notLike, sql } from 'drizzle-orm'
import { getDrizzleDb } from './db'

/** Stores new patterns and returns them. One that exists already keeps its template and its status. */
export async function insertNewPatterns(distinct: DistinctPattern[]): Promise<Pick<Pattern, 'id' | 'name'>[]> {
  if (distinct.length === 0) return []
  const db = getDrizzleDb()
  const rows = distinct.map((p) => ({
    name: murmurHash32(p.groupingTemplate),
    groupingPattern: p.groupingTemplate,
    extractionPattern: p.template,
    normalizerVersion: NORMALIZER_VERSION,
    type: p.patternType,
    status: p.status,
    isActive: true,
    usageCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  }))

  return db
    .insert(patterns)
    .values(rows)
    .onConflictDoNothing({ target: patterns.name })
    .returning({ id: patterns.id, name: patterns.name })
}

/** A draft without a place for the merchant, with how many messages are linked to it. */
export type DraftWithoutPlace = Pick<Pattern, 'id' | 'name' | 'type' | 'extractionPattern'> & { links: number }

/** The formats that still need review and have no place for the merchant in their template (#277). */
export async function getDraftsWithoutMerchantPlace(): Promise<DraftWithoutPlace[]> {
  return getDrizzleDb()
    .select({
      id: patterns.id,
      name: patterns.name,
      type: patterns.type,
      extractionPattern: patterns.extractionPattern,
      links: sql<number>`(SELECT COUNT(*) FROM ${patternSmsGroup} WHERE ${patternSmsGroup.patternId} = ${patterns.id})`,
    })
    .from(patterns)
    .where(
      and(
        eq(patterns.status, PATTERN_STATUS.NeedsReview),
        notLike(patterns.extractionPattern, `%${MERCHANT_PLACEHOLDER}%`)
      )
    )
}

/** A format's status now, or undefined when it is gone. */
export async function getPatternStatusById(id: number): Promise<PatternStatus | undefined> {
  const [row] = await getDrizzleDb().select({ status: patterns.status }).from(patterns).where(eq(patterns.id, id))
  return row?.status
}

/**
 * Gives a draft a new template, only while it still needs review: a format the user approved or ignored meanwhile
 * stays as it is. Its status and `updatedAt`, the time of the user's review, stay too.
 */
export async function updateDraftTemplate(id: number, extractionPattern: string): Promise<void> {
  await getDrizzleDb()
    .update(patterns)
    .set({ extractionPattern })
    .where(and(eq(patterns.id, id), eq(patterns.status, PATTERN_STATUS.NeedsReview)))
}

/** `updatedAt` is when the user reviewed the pattern: now, or the earlier time when a change is taken back. */
/** Sets a format's status, as decided by the user unless `decidedBy` says otherwise (#282). */
export async function updatePatternStatusById(
  id: number,
  status: PatternStatus,
  updatedAt: Date = new Date(),
  decidedBy: FormatDecider | null = FORMAT_DECIDER.User
) {
  const db = getDrizzleDb()
  await db.update(patterns).set({ status, updatedAt, decidedBy }).where(eq(patterns.id, id))
}

export async function updatePatternTemplateByName(name: string, extractionPattern: string) {
  const db = getDrizzleDb()
  await db
    .update(patterns)
    .set({
      extractionPattern,
      extractionRegex: null,
      updatedAt: new Date(),
      status: PATTERN_STATUS.Approved,
      decidedBy: FORMAT_DECIDER.User,
    })
    .where(eq(patterns.name, name))
}

export async function incrementPatternUsageByName(name: string, count: number) {
  if (count <= 0) return
  const db = getDrizzleDb()
  await db
    .update(patterns)
    .set({ usageCount: sql`${patterns.usageCount} + ${count}`, lastUsedAt: new Date(), updatedAt: new Date() })
    .where(eq(patterns.name, name))
}

export interface PatternsByStatus {
  active: Pattern[]
  rejected: Pattern[]
}

export async function getPatterns(): Promise<PatternsByStatus> {
  const db = getDrizzleDb()
  try {
    const allPatterns = await db.select().from(patterns)

    return allPatterns.reduce<PatternsByStatus>(
      (acc, p) => {
        if (p.status === PATTERN_STATUS.Rejected) {
          acc.rejected.push(p)
        } else if (p.isActive) {
          acc.active.push(p)
        }
        return acc
      },
      { active: [], rejected: [] }
    )
  } catch {
    return { active: [], rejected: [] }
  }
}

/** Links SMS that have no pattern yet (getUnlinkedSms). */
export async function insertPatternSmsLinks(links: NewPatternSmsGroup[]): Promise<void> {
  if (links.length === 0) return
  await getDrizzleDb().insert(patternSmsGroup).values(links)
}

/** An SMS belongs to one pattern: one that has a link already keeps it. */
export async function ensurePatternSmsGroupLink(patternId: number, smsId: number, confidence: number = 1.0) {
  await ensurePatternSmsLinks([{ patternId, smsId, confidence }])
}

/** As ensurePatternSmsGroupLink, for several. */
export async function ensurePatternSmsLinks(links: NewPatternSmsGroup[]): Promise<void> {
  if (links.length === 0) return
  const linked = await getDrizzleDb()
    .select({ smsId: patternSmsGroup.smsId })
    .from(patternSmsGroup)
    .where(
      inArray(
        patternSmsGroup.smsId,
        links.map(({ smsId }) => smsId)
      )
    )
  const linkedIds = new Set(linked.map(({ smsId }) => smsId))
  await insertPatternSmsLinks(links.filter(({ smsId }) => !linkedIds.has(smsId)))
}

/**
 * How many formats the user has reviewed: approved or ignored. `since` counts only those reviewed from then on,
 * whenever they were found: a review sets updated_at.
 */
export async function countReviewedFormats(since?: Date): Promise<number> {
  const [row] = await getDrizzleDb()
    .select({ count: count() })
    .from(patterns)
    .where(and(ne(patterns.status, PATTERN_STATUS.NeedsReview), since ? gte(patterns.updatedAt, since) : undefined))
  return row?.count ?? 0
}
