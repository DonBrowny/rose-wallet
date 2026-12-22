import type { Category } from '@/db/schema'
import { createCategory } from '@/services/database/categories-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import React from 'react'
import { ALL_CATEGORIES_QUERY_KEY, useCreateCategory } from './use-categories'

jest.mock('@/services/database/categories-repository', () => ({ createCategory: jest.fn() }))

function category(id: number, name: string): Category {
  return { id, name, parentId: null, isFavorite: false, icon: null, colorSlot: id } as Category
}

async function renderCreate(stored?: Category[]) {
  // Infinite gcTime so no garbage-collection timer keeps jest from exiting.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  })
  if (stored) client.setQueryData(ALL_CATEGORIES_QUERY_KEY, stored)
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = await renderHook(() => useCreateCategory(), { wrapper })
  return { ...hook, client }
}

beforeEach(() => jest.clearAllMocks())

describe('useCreateCategory', () => {
  it('adds the new category to the list before it resolves', async () => {
    const pets = category(3, 'Pets')
    jest.mocked(createCategory).mockResolvedValue(pets)
    const { result, client } = await renderCreate([category(1, 'Groceries')])

    let created: Category | undefined
    await act(async () => {
      created = await result.current.mutateAsync('Pets')
    })

    expect(created).toBe(pets)
    expect(createCategory).toHaveBeenCalledWith('Pets')
    expect(client.getQueryData<Category[]>(ALL_CATEGORIES_QUERY_KEY)?.map(({ name }) => name)).toEqual([
      'Groceries',
      'Pets',
    ])
  })

  it('does not list an existing category twice', async () => {
    const groceries = category(1, 'Groceries')
    jest.mocked(createCategory).mockResolvedValue(groceries)
    const { result, client } = await renderCreate([groceries])

    await act(async () => {
      await result.current.mutateAsync('groceries')
    })

    expect(client.getQueryData(ALL_CATEGORIES_QUERY_KEY)).toEqual([groceries])
  })
})
