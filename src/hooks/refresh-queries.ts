import type { Query, QueryClient, QueryKey } from '@tanstack/react-query'

const isFirstRead = ({ state }: Query) => state.fetchStatus === 'fetching' && state.data === undefined

/**
 * The reads for the first time that are under way for these keys. Such a read can have started before a change. It has no
 * data yet that could be changed, and invalidateQueries() does not start it again: it takes it for the new one.
 */
function firstReads(queryClient: QueryClient, queryKeys: readonly QueryKey[]): Query[] {
  return queryKeys.flatMap((queryKey) => queryClient.getQueryCache().findAll({ queryKey, predicate: isFirstRead }))
}

async function ended(reads: Query[]): Promise<void> {
  // Of a query that is being read, fetch() gives that read. One that fails is the screen's to tell.
  await Promise.all(reads.map((query) => query.fetch().catch(() => {})))
}

/** Resolves once none of these is being read for the first time. */
export function firstReadsEnd(queryClient: QueryClient, ...queryKeys: QueryKey[]): Promise<void> {
  return ended(firstReads(queryClient, queryKeys))
}

/** invalidateQueries() for a change that can come during the first read: what that gives is then read again too. */
export async function refreshQueries(queryClient: QueryClient, queryKey: QueryKey): Promise<void> {
  const reads = firstReads(queryClient, [queryKey])
  // Asked for before invalidateQueries(), which waits for them too: once a read is over, fetch() would start another.
  const done = ended(reads)
  await queryClient.invalidateQueries({ queryKey })
  if (reads.length === 0) return
  await done
  await queryClient.invalidateQueries({ queryKey })
}
