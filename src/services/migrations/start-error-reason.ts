import { DrizzleQueryError } from 'drizzle-orm/errors'

/** How far down the causes of an error are followed: one can be its own cause. */
const MAX_CAUSES = 5

/**
 * Why the app cannot start, for the small line on the start screen. No personal data: Drizzle writes the values of a
 * failed query into its own message, so the reason is the error under it. That is SQLite's, which names tables and
 * columns only.
 */
export function startErrorReason(error: unknown): string {
  let reason = error as Partial<Error> | null | undefined
  for (let depth = 0; depth < MAX_CAUSES && reason?.cause; depth += 1) {
    reason = reason.cause as Partial<Error>
  }
  // Not `instanceof Error`: what a native module throws need not be this runtime's own.
  if (reason instanceof DrizzleQueryError || typeof reason?.message !== 'string') return 'Unknown error'
  return reason.message || 'Unknown error'
}
