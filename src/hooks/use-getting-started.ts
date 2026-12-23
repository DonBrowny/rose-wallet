import { getDrizzleDb } from '@/services/database/db'
import { countReviewedFormats } from '@/services/database/patterns-repository'
import { countExpensesAdded } from '@/services/database/transactions-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useQuery } from '@tanstack/react-query'
import { useMMKVBoolean, useMMKVString } from 'react-native-mmkv'

export const GETTING_STARTED_PATTERNS_QUERY_KEY = 'getting-started-patterns'
export const GETTING_STARTED_TRANSACTIONS_QUERY_KEY = 'getting-started-transactions'

export interface GettingStartedProgress {
  formatsReviewed: number
  expensesAdded: number
}

/** When "Show the tour again" was last tapped. Undefined for a first tour, which counts everything. */
function parseRestart(saved: string | undefined): Date | undefined {
  const time = Number.parseInt(saved ?? '', 10)
  return Number.isNaN(time) ? undefined : new Date(time)
}

/** Brings the getting-started card back to Home, with both tasks to do again. */
export function restartGettingStarted(): void {
  storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT, Date.now().toString())
  storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, false)
}

/**
 * Home's getting-started card: how far its tasks are, counted in the database. Undefined while that loads, and for
 * good after `dismiss` (Skip tour, or Close), until restartGettingStarted.
 */
export function useGettingStarted() {
  const [seen = false, setSeen] = useMMKVBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN, storage)
  const [savedRestart] = useMMKVString(MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT, storage)
  const since = parseRestart(savedRestart)
  const sinceKey = since?.getTime() ?? null

  const { data: formatsReviewed } = useQuery({
    queryKey: [GETTING_STARTED_PATTERNS_QUERY_KEY, sinceKey],
    queryFn: () => countReviewedFormats(since),
    enabled: !seen,
  })
  const { data: expensesAdded } = useQuery({
    queryKey: [GETTING_STARTED_TRANSACTIONS_QUERY_KEY, sinceKey],
    queryFn: () => countExpensesAdded(getDrizzleDb(), since),
    enabled: !seen,
  })

  const progress: GettingStartedProgress | undefined =
    seen || formatsReviewed === undefined || expensesAdded === undefined
      ? undefined
      : { formatsReviewed, expensesAdded }

  return { progress, dismiss: () => setSeen(true) }
}
