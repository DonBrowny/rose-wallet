// For specs: the part of expo-sqlite's SQLiteDatabase that drizzle-orm/expo-sqlite calls, over node:sqlite. With it a
// spec runs the app's own Drizzle driver and migrator (src/app/_layout.tsx) on a database built by build-db.ts.
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'

type Params = SQLInputValue[]

export function expoSqliteOn(db: DatabaseSync) {
  return {
    prepareSync(sql: string) {
      return {
        executeSync(params: Params = []) {
          const statement = db.prepare(sql)
          // A statement that returns rows is read; any other is run.
          if (statement.columns().length) {
            const rows = statement.all(...params)
            return {
              changes: 0,
              lastInsertRowId: 0,
              getAllSync: () => rows,
              getFirstSync: () => rows[0] ?? null,
            }
          }
          const { changes, lastInsertRowid } = statement.run(...params)
          return {
            changes: Number(changes),
            lastInsertRowId: Number(lastInsertRowid),
            getAllSync: () => [],
            getFirstSync: () => null,
          }
        },
        executeForRawResultSync(params: Params = []) {
          const statement = db.prepare(sql)
          statement.setReturnArrays(true)
          const rows = statement.columns().length ? statement.all(...params) : (statement.run(...params), [])
          return { getAllSync: () => rows }
        },
        finalizeSync() {},
      }
    },
  }
}
