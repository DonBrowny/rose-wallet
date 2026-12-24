import { startErrorReason } from './start-error-reason'

export interface Migration {
  id: string
  name: string
  shouldRun: () => boolean | Promise<boolean>
  run: () => Promise<void>
}

export interface MigrationRunnerResult {
  success: boolean
  error?: string
}

function failed(migration: Migration, error: unknown): MigrationRunnerResult {
  return { success: false, error: `${migration.id}: ${startErrorReason(error)}` }
}

/**
 * Runs the migrations that say they should run, in order, and stops at the first one that fails, also when it fails to
 * say whether it should. It never rejects. Nothing is recorded: each migration finds out from the data what is left to
 * do, so the next start tries again.
 */
export async function runMigrations(migrations: Migration[]): Promise<MigrationRunnerResult> {
  const pending: Migration[] = []
  for (const migration of migrations) {
    try {
      if (await migration.shouldRun()) pending.push(migration)
    } catch (error) {
      return failed(migration, error)
    }
  }

  for (const migration of pending) {
    try {
      await migration.run()
    } catch (error) {
      return failed(migration, error)
    }
  }

  return { success: true }
}
