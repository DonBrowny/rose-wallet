import type { Category } from '@/db/schema'
import { createCategory, getAllCategories } from '@/services/database/categories-repository'
import { getCategoryUsage } from '@/services/database/category-edits-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import React from 'react'
import { useCreatePickerCategory, usePickerCategories } from './use-picker-categories'

jest.mock('@/services/database/categories-repository', () => ({
  createCategory: jest.fn(),
  getAllCategories: jest.fn(),
}))
jest.mock('@/services/database/category-edits-repository', () => ({ getCategoryUsage: jest.fn() }))

function category(id: number, name: string): Category {
  return { id, name, parentId: null, isFavorite: false, icon: null, colorSlot: id } as Category
}

async function renderWith<T>(hook: () => T) {
  // Infinite gcTime so no garbage-collection timer keeps jest from exiting.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { retry: false, gcTime: Infinity } },
  })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(hook, { wrapper })
}

beforeEach(() => jest.clearAllMocks())

describe('usePickerCategories', () => {
  it('gives each category its number of expenses and last use, and none to a category with no expenses', async () => {
    jest.mocked(getAllCategories).mockResolvedValue([category(1, 'Groceries'), category(2, 'Pets')])
    jest.mocked(getCategoryUsage).mockResolvedValue([{ categoryId: 1, count: 61, total: 9000, lastUsed: 1700 }])

    const { result } = await renderWith(usePickerCategories)

    await waitFor(() => expect(result.current[0]?.expenseCount).toBe(61))
    expect(result.current).toEqual([
      expect.objectContaining({ id: 1, name: 'Groceries', expenseCount: 61, lastUsed: 1700 }),
      expect.objectContaining({ id: 2, name: 'Pets', expenseCount: 0, lastUsed: null }),
    ])
  })

  it('still lists the categories when the usage cannot be read', async () => {
    jest.mocked(getAllCategories).mockResolvedValue([category(1, 'Groceries')])
    jest.mocked(getCategoryUsage).mockRejectedValue(new Error('locked'))

    const { result } = await renderWith(usePickerCategories)

    await waitFor(() => expect(result.current).toHaveLength(1))
    expect(result.current[0]).toMatchObject({ name: 'Groceries', expenseCount: 0, lastUsed: null })
  })
})

describe('useCreatePickerCategory', () => {
  it('gives back the new category as a picker shows it, with no expenses yet', async () => {
    jest.mocked(createCategory).mockResolvedValue(category(3, 'Pet care'))
    const { result } = await renderWith(useCreatePickerCategory)

    let created: unknown
    await act(async () => {
      created = await result.current('Pet care')
    })

    expect(created).toMatchObject({ id: 3, name: 'Pet care', expenseCount: 0, lastUsed: null })
  })
})
