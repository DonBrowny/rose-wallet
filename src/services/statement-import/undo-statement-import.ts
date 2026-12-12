import type { AppDb } from '@/services/database/app-db'
import { deleteStatementImport, getStatementImport } from '@/services/database/statement-imports-repository'

/**
 * Remove the rows a statement import inserted, and the import itself. Importing the file
 * again inserts them again. Merchants and aliases the import created are kept, so the
 * next import finds them. Returns how many transactions were removed.
 */
export async function undoStatementImport(db: AppDb, importId: number): Promise<number> {
  const record = await getStatementImport(db, importId)
  if (!record) throw new Error(`undoStatementImport: statement import ${importId} does not exist`)
  return deleteStatementImport(db, importId)
}
