import { getDrizzleDb } from '@/services/database/db'
import { appMigrations, runMigrations, type MigrationRunnerResult } from '@/services/migrations'
import { startErrorReason } from '@/services/migrations/start-error-reason'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import migrations from '../drizzle/migrations'

export type StartState =
  | { status: 'starting' }
  | { status: 'ready' }
  /** `retry` starts over, from opening the database. */
  | { status: 'failed'; reason: string; retry: () => void }

interface AppStartProps {
  /** Draws what there is at each step. The database can be used from `ready` on. */
  children: (start: StartState) => ReactNode
}

/**
 * What has to happen before anything reads the database: it is opened, and both sets of migrations run. Every React
 * root of the app goes through it (the app's own in src/app/_layout.tsx, the share sheet's in src/screens/share-screen),
 * because each can be the first to start after an update.
 */
export function AppStart({ children }: AppStartProps) {
  const [attempt, setAttempt] = useState(0)

  return (
    // With a new key it starts over, from opening the database, as a restart of the app does.
    <OpenDatabase
      key={attempt}
      retry={() => setAttempt((count) => count + 1)}
    >
      {children}
    </OpenDatabase>
  )
}

type StepProps = AppStartProps & { retry: () => void }

type Db = ReturnType<typeof getDrizzleDb>

/** Not when this file loads: an error there comes before anything is drawn, so nothing could show it. */
function openDatabase(): { db: Db } | { error: string } {
  try {
    return { db: getDrizzleDb() }
  } catch (error) {
    return { error: startErrorReason(error) }
  }
}

function OpenDatabase({ retry, children }: StepProps) {
  const [opened] = useState(openDatabase)

  if ('error' in opened) return children({ status: 'failed', reason: `Database error: ${opened.error}`, retry })
  return (
    <Migrate
      db={opened.db}
      retry={retry}
    >
      {children}
    </Migrate>
  )
}

let running: Promise<MigrationRunnerResult> | null = null

/** One run at a time: with both roots starting together, each would else change the same rows. */
function runAppMigrations(): Promise<MigrationRunnerResult> {
  running ??= runMigrations(appMigrations).finally(() => {
    running = null
  })
  return running
}

function Migrate({ db, retry, children }: StepProps & { db: Db }) {
  const { success, error } = useMigrations(db, migrations)
  const [appMigrationsComplete, setAppMigrationsComplete] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const migrationRunning = useRef(false)

  useEffect(() => {
    if (success && !appMigrationsComplete && !migrationRunning.current) {
      migrationRunning.current = true
      runAppMigrations()
        .then((result) => {
          if (!result.success) {
            setMigrationError(result.error ?? 'Unknown error')
          } else {
            setAppMigrationsComplete(true)
          }
        })
        // runMigrations does not reject. If it ever does, the user must not wait on "Setting up app…" for good.
        .catch((reason) => setMigrationError(startErrorReason(reason)))
    }
  }, [success, appMigrationsComplete])

  const reason = error
    ? `Migration error: ${startErrorReason(error)}`
    : migrationError && `App migration error: ${migrationError}`
  if (reason) return children({ status: 'failed', reason, retry })
  return children({ status: success && appMigrationsComplete ? 'ready' : 'starting' })
}
