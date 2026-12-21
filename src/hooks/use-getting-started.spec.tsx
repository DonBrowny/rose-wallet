import { fetchPatterns } from '@/services/database/patterns-repository'
import { getExpenseStats } from '@/services/database/transactions-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import React from 'react'
import { useGettingStarted } from './use-getting-started'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/patterns-repository', () => ({ fetchPatterns: jest.fn() }))
jest.mock('@/services/database/transactions-repository', () => ({ getExpenseStats: jest.fn() }))

async function renderWith(statuses: string[], count: number) {
  jest.mocked(fetchPatterns).mockResolvedValue(statuses.map((status) => ({ status })) as never)
  jest.mocked(getExpenseStats).mockResolvedValue({ count } as never)
  // Infinite gcTime so no garbage-collection timer keeps jest from exiting.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(() => useGettingStarted(), { wrapper })
}

describe('useGettingStarted', () => {
  it('keeps the expenses locked until enough message formats are reviewed', async () => {
    const { result } = await renderWith(['approved', 'needs-review'], 0)

    await waitFor(() => expect(result.current.patternProgress).toBe('1/2 reviewed'))
    expect(result.current.expenseStatus).toBe('locked')
    expect(result.current.expenseProgress).toBe('Review message formats first')
  })

  it('unlocks the expenses after that, counting ignored formats as reviewed', async () => {
    const { result } = await renderWith(['approved', 'rejected'], 1)

    await waitFor(() => expect(result.current.patternStatus).toBe('completed'))
    await waitFor(() => expect(result.current.expenseProgress).toMatch(/^1\/\d+ added$/))
    expect(result.current.expenseStatus).toBe('pending')
  })
})
