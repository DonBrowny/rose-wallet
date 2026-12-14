import { statementTemplates } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { defaultTemplates } from '@/utils/statement/default-templates'
import type { StatementTemplate } from '@/utils/statement/types'

/**
 * Every template an import can use: the user's own first, then the bundled defaults, so
 * detection tries the user's before the defaults.
 */
export async function loadStatementTemplates(db: AppDb): Promise<StatementTemplate[]> {
  return [...(await loadUserTemplates(db)), ...defaultTemplates]
}

/** The user's templates. A row whose definition is not valid JSON is skipped. */
export async function loadUserTemplates(db: AppDb): Promise<StatementTemplate[]> {
  const rows = await db.select().from(statementTemplates)
  return rows.flatMap((row) => {
    const template = templateFromRow(row)
    return template ? [template] : []
  })
}

function templateFromRow(row: typeof statementTemplates.$inferSelect): StatementTemplate | null {
  try {
    const definition = JSON.parse(row.definition) as StatementTemplate
    return { ...definition, id: String(row.id), name: row.name, bank: row.bank ?? definition.bank }
  } catch {
    return null
  }
}
