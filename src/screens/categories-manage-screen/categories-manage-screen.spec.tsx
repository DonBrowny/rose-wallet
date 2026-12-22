import type { Category } from '@/db/schema'
import { getAllCategories } from '@/services/database/categories-repository'
import { getCategoryUsage } from '@/services/database/category-edits-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { CategoriesManageScreen, toManagedCategories } from './categories-manage-screen'

const mockRouter = { back: jest.fn(), push: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useFocusEffect: jest.fn() }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/category-edits-repository')

function category(id: number, name: string, values: Partial<Category> = {}): Category {
  return { id, name, parentId: null, isFavorite: false, icon: null, colorSlot: id % 10, ...values }
}

const ALL = [
  category(1, 'Food & dining', { isFavorite: true, icon: 'utensils' }),
  category(2, 'Pets', { isFavorite: true }),
  category(3, 'Other'),
  category(4, 'Gym'),
]

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(getAllCategories).mockResolvedValue(ALL)
  jest.mocked(getCategoryUsage).mockResolvedValue([
    { categoryId: 1, count: 84, total: 18000, lastUsed: null },
    { categoryId: 2, count: 2, total: 2049, lastUsed: null },
  ])
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <CategoriesManageScreen />
    </QueryClientProvider>
  )
  await screen.findByTestId(/^categories-manage-(list|error)$/)
}

describe('CategoriesManageScreen', () => {
  it('lists every category from the database with its count, built in by the known names', async () => {
    await renderScreen()

    expect(screen.getByRole('button', { name: 'Pets, 2 expenses, on the Home strip' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Gym, 0 expenses' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Food & dining, 84 expenses, on the Home strip' })).toBeTruthy()
    expect(screen.getByTestId('categories-manage-row-3').props.accessibilityLabel).toBe('Other, 0 expenses')
  })

  it.each([
    [
      'a row',
      () => screen.getByRole('button', { name: 'Gym, 0 expenses' }),
      { pathname: '/(shared)/settings/category/[id]', params: { id: '4' } },
    ],
    ['+ New', () => screen.getByRole('button', { name: 'New category' }), '/(shared)/settings/category/new'],
    ['the Home strip link', () => screen.getByTestId('categories-manage-strip'), '/(shared)/home-strip'],
  ])('%s opens its screen', async (_, target, route) => {
    await renderScreen()

    await fireEvent.press(target())
    expect(mockRouter.push).toHaveBeenCalledWith(route)
  })

  it('goes back', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('offers Try again when the counts cannot be read, and reads them again', async () => {
    jest.mocked(getCategoryUsage).mockRejectedValueOnce(new Error('locked'))
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('categories-manage-list')).toBeTruthy()
    expect(getCategoryUsage).toHaveBeenCalledTimes(2)
  })
})

describe('toManagedCategories', () => {
  it('gives each category its kind, look, count and Home strip place', () => {
    expect(toManagedCategories(ALL, [{ categoryId: 2, count: 2, total: 2049, lastUsed: null }])).toEqual([
      expect.objectContaining({
        id: 1,
        kind: 'builtIn',
        count: 0,
        onStrip: true,
        look: expect.objectContaining({ kind: 'icon' }),
      }),
      expect.objectContaining({
        id: 2,
        kind: 'yours',
        count: 2,
        onStrip: true,
        look: expect.objectContaining({ kind: 'letter' }),
      }),
      expect.objectContaining({ id: 3, kind: 'fixed', look: expect.objectContaining({ kind: 'neutral' }) }),
      expect.objectContaining({ id: 4, kind: 'yours', count: 0, onStrip: false }),
    ])
  })
})
