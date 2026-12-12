import type * as schema from '@/db/schema'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'

/**
 * A Drizzle handle on the app's schema: the app's expo-sqlite instance, a local libsql
 * file (specs, the local statement-import command), or a transaction on either.
 * Repositories that take one instead of calling getDrizzleDb() run outside Expo.
 */
export type AppDb = BaseSQLiteDatabase<'sync' | 'async', any, typeof schema>
