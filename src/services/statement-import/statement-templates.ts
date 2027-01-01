import { statementTemplates } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { knownHeadings, type KnownHeadings } from '@/utils/statement-template-builder/known-headings'
import { defaultTemplates } from '@/utils/statement/default-templates'
import type { StatementTemplate } from '@/utils/statement/types'
import { eq } from 'drizzle-orm'

export interface UserStatementTemplate {
  /** Row id in statement_templates. The template's own id is the same, as text. */
  rowId: number
  template: StatementTemplate
}

export interface DefaultStatementTemplate {
  template: StatementTemplate
  /** The user's edited copy that replaces this default, if any. */
  replacedBy: UserStatementTemplate | null
}

export interface StatementTemplateList {
  user: UserStatementTemplate[]
  defaults: DefaultStatementTemplate[]
}

/**
 * Every template an import can use: the user's own first, then the bundled defaults, so
 * detection tries the user's before the defaults. A default the user made an edited copy
 * of is left out: the copy replaces it.
 */
export async function loadStatementTemplates(db: AppDb): Promise<StatementTemplate[]> {
  const { user, defaults } = await listStatementTemplates(db)
  return [
    ...user.map((entry) => entry.template),
    ...defaults.filter((entry) => !entry.replacedBy).map((entry) => entry.template),
  ]
}

/**
 * The headings the templates there are know, for the template builder's marks (#286): the user's own, then the
 * defaults that no copy of the user's replaces, as an import tries them. A deleted template is gone from them.
 */
export async function loadKnownHeadings(db: AppDb): Promise<KnownHeadings> {
  const { user, defaults } = await listStatementTemplates(db)
  return knownHeadings(
    user.map((entry) => entry.template),
    defaults.filter((entry) => !entry.replacedBy).map((entry) => entry.template)
  )
}

/** The user's templates, oldest first, and the defaults, each with the copy that replaces it. */
export async function listStatementTemplates(db: AppDb): Promise<StatementTemplateList> {
  const user = await loadUserTemplateRows(db)
  return {
    user,
    defaults: defaultTemplates.map((template) => ({
      template,
      replacedBy: user.find((entry) => entry.template.copyOf === template.id) ?? null,
    })),
  }
}

/**
 * Save a template the user built: a new row when `rowId` is null, else that row updated.
 * Resolves to the template as an import loads it (its id is the row id).
 */
export async function saveUserTemplate(
  db: AppDb,
  template: StatementTemplate,
  rowId: number | null
): Promise<StatementTemplate> {
  const values = { name: template.name, bank: template.bank, definition: JSON.stringify(template) }
  let id = rowId
  if (id === null) {
    const [row] = await db.insert(statementTemplates).values(values).returning({ id: statementTemplates.id })
    id = row.id
  } else {
    await db
      .update(statementTemplates)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(statementTemplates.id, id))
  }
  return { ...template, id: String(id) }
}

/**
 * Delete one of the user's templates. Imports made with it keep their transactions and
 * their history entry, which holds the template's name, not a link to it.
 */
export async function deleteUserTemplate(db: AppDb, rowId: number): Promise<void> {
  await db.delete(statementTemplates).where(eq(statementTemplates.id, rowId))
}

/** The user's templates, oldest first. A row whose definition is not valid JSON is skipped. */
async function loadUserTemplateRows(db: AppDb): Promise<UserStatementTemplate[]> {
  const rows = await db.select().from(statementTemplates)
  return rows
    .sort((a, b) => a.id - b.id)
    .flatMap((row) => {
      const template = templateFromRow(row)
      return template ? [{ rowId: row.id, template }] : []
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
