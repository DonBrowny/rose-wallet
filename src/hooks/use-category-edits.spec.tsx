import {
  createStyledCategory,
  deleteCategory,
  updateCategory,
  type CategoryStyle,
} from '@/services/database/category-edits-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import React from 'react'
import {
  ALL_CATEGORIES_QUERY_KEY,
  CATEGORY_USAGE_QUERY_KEY,
  FAVORITE_CATEGORIES_QUERY_KEY,
  useCreateStyledCategory,
  useDeleteCategory,
  useUpdateCategory,
} from './use-categories'
import { CATEGORY_TOTALS_QUERY_KEY } from './use-get-category-totals'
import { EXPENSES_BY_MONTH_QUERY_KEY } from './use-get-expenses-by-month'
import { RECENT_EXPENSES_QUERY_KEY } from './use-get-recent-expenses'
import { MERCHANT_CATEGORIES_QUERY_KEY } from './use-merchant-categories'

jest.mock('@/services/database/category-edits-repository', () => ({
  createStyledCategory: jest.fn(),
  deleteCategory: jest.fn(),
  updateCategory: jest.fn(),
  getCategoryUsage: jest.fn(),
}))

// What a category's name and look reach: the pickers, the Home strip, Home's recent rows, the lists and the totals.
const SHOWN_KEYS = [
  ALL_CATEGORIES_QUERY_KEY,
  FAVORITE_CATEGORIES_QUERY_KEY,
  CATEGORY_USAGE_QUERY_KEY,
  MERCHANT_CATEGORIES_QUERY_KEY,
  RECENT_EXPENSES_QUERY_KEY,
  [EXPENSES_BY_MONTH_QUERY_KEY, 2026, 11],
  [CATEGORY_TOTALS_QUERY_KEY, 2026, 11],
]

const STYLE: CategoryStyle = { name: 'Animals', icon: 'paw-print', colorSlot: 6 }

async function renderWithCache<T>(useHook: () => T) {
  // Infinite gcTime so no garbage-collection timer keeps jest from exiting.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  })
  for (const key of SHOWN_KEYS) client.setQueryData(key, [])
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = await renderHook(useHook, { wrapper })
  return { ...hook, client }
}

function staleKeys(client: QueryClient) {
  return SHOWN_KEYS.filter((key) => client.getQueryState(key)?.isInvalidated)
}

beforeEach(() => jest.clearAllMocks())

describe('category edit hooks', () => {
  it('a rename or restyle refreshes everything that shows the category', async () => {
    jest.mocked(updateCategory).mockResolvedValue({} as never)
    const { result, client } = await renderWithCache(() => useUpdateCategory())

    await act(async () => {
      await result.current.mutateAsync({ id: 10, style: STYLE })
    })

    expect(updateCategory).toHaveBeenCalledWith(10, STYLE)
    expect(staleKeys(client)).toEqual(SHOWN_KEYS)
  })

  it('a delete refreshes everything that shows the category', async () => {
    jest.mocked(deleteCategory).mockResolvedValue(2)
    const { result, client } = await renderWithCache(() => useDeleteCategory())

    await act(async () => {
      await result.current.mutateAsync(10)
    })

    expect(jest.mocked(deleteCategory).mock.calls[0][0]).toBe(10)
    expect(staleKeys(client)).toEqual(SHOWN_KEYS)
  })

  it('a new category reaches the pickers', async () => {
    jest.mocked(createStyledCategory).mockResolvedValue({} as never)
    const { result, client } = await renderWithCache(() => useCreateStyledCategory())

    await act(async () => {
      await result.current.mutateAsync(STYLE)
    })

    expect(jest.mocked(createStyledCategory).mock.calls[0][0]).toEqual(STYLE)
    expect(staleKeys(client)).toContainEqual(ALL_CATEGORIES_QUERY_KEY)
  })

  it('a failed save refreshes nothing', async () => {
    jest.mocked(updateCategory).mockRejectedValue(new Error('disk full'))
    const { result, client } = await renderWithCache(() => useUpdateCategory())

    await act(async () => {
      await expect(result.current.mutateAsync({ id: 10, style: STYLE })).rejects.toThrow('disk full')
    })

    expect(staleKeys(client)).toEqual([])
  })
})
