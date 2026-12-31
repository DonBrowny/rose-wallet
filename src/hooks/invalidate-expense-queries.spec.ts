import { QueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('invalidateExpenseQueries', () => {
  it.each(['expenses-by-month', 'category-totals', 'monthly-totals'])('makes %s stale, for every month', (key) => {
    const queryClient = new QueryClient()
    queryClient.setQueryData([key, 2026, 7], [])
    queryClient.setQueryData([key, 2026, 6], [])

    invalidateExpenseQueries(queryClient)

    expect(queryClient.getQueryState([key, 2026, 7])?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState([key, 2026, 6])?.isInvalidated).toBe(true)
    queryClient.clear()
  })

  it('makes each category’s count and last use stale, for the pickers’ recent list', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['category-usage'], [])

    invalidateExpenseQueries(queryClient)

    expect(queryClient.getQueryState(['category-usage'])?.isInvalidated).toBe(true)
    queryClient.clear()
  })

  it('makes an open expense’s receipts stale, and what the result of a scan says of them', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['expense-receipts', 5], [])
    queryClient.setQueryData(['scan-additions', 1], [])

    invalidateExpenseQueries(queryClient)

    expect(queryClient.getQueryState(['expense-receipts', 5])?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(['scan-additions', 1])?.isInvalidated).toBe(true)
    queryClient.clear()
  })

  it('makes an open expense’s screenshot stale, for one that a share has just brought', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['expense-screenshot', 5], null)

    invalidateExpenseQueries(queryClient)

    expect(queryClient.getQueryState(['expense-screenshot', 5])?.isInvalidated).toBe(true)
    queryClient.clear()
  })
})
