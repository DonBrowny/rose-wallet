import { PATTERN_STATUS, patterns, SMS_MATCH_STATUS, smsMessages, type TransactionType } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { formatDirection } from '@/utils/pattern/format-direction'
import { eq } from 'drizzle-orm'
import { releaseHeldBack } from '@/services/database/held-back-repository'
import { checkFormatLinksAgain } from './format-links-migration'
import type { Migration } from './migration-runner'
import type { RecomputeCapableDb } from './normalizer-recompute-migration'

interface FormatToTurn {
  id: number
  type: TransactionType
  isIgnored: boolean
}

/** The stored formats whose direction is not that of their template (formatDirection), with the one they get. */
async function formatsToTurn(db: RecomputeCapableDb): Promise<FormatToTurn[]> {
  const rows = await db
    .select({ id: patterns.id, template: patterns.extractionPattern, type: patterns.type, status: patterns.status })
    .from(patterns)
  return rows.flatMap(({ id, template, type, status }) => {
    const direction = formatDirection(template)
    if (!direction || direction === type) return []
    return [{ id, type: direction, isIgnored: status === PATTERN_STATUS.Rejected }]
  })
}

/**
 * Gives each stored format the direction of its messages (#270): until then every format was stored as money out, and
 * read money in as spends. A format the user approved changes too. When an ignored one changes, the held-back
 * messages that no ignored format of their direction holds back any more return afterwards (releaseHeldBack, #279);
 * a stop before that leaves them to the next scan, and the next start finishes the turns. Nothing is
 * marked as done: it runs again whenever the rules say another direction (#271). A turn has the link repair run again
 * (checkFormatLinksAgain).
 */
export async function turnFormatDirections(db: RecomputeCapableDb): Promise<number> {
  const turns = await formatsToTurn(db)
  if (turns.length > 0) checkFormatLinksAgain()
  for (const { id, type } of turns) await db.update(patterns).set({ type }).where(eq(patterns.id, id))
  if (turns.some(({ isIgnored }) => isIgnored)) await releaseHeldBack(db)
  return turns.length
}

export const formatDirectionMigration: Migration = {
  id: 'format-direction',
  name: 'Message formats of money in',
  shouldRun: async () => (await formatsToTurn(getDrizzleDb())).length > 0,
  run: async () => {
    await turnFormatDirections(getDrizzleDb())
  },
}
