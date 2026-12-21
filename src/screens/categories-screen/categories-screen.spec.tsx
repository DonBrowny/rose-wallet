import { fetchCategoryTotals } from '@/services/database/transactions-repository'
import type { CategoryTotal } from '@/types/expense'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { CategoriesScreen } from './categories-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')

const food: CategoryTotal = {
  categoryId: 1,
  categoryName: 'Food',
  categoryIcon: 'utensils',
  categoryColorSlot: 0,
  total: 480,
  count: 2,
}

let queryClient: QueryClient

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 7, 18, 9, 30) })
  jest.clearAllMocks()
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  jest.useRealTimers()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <CategoriesScreen />
    </QueryClientProvider>
  )
  await act(() => jest.advanceTimersByTimeAsync(10))
}

describe('CategoriesScreen', () => {
  it("shows this month's categories from the database, and goes back", async () => {
    jest.mocked(fetchCategoryTotals).mockResolvedValue([food])
    await renderScreen()

    expect(fetchCategoryTotals).toHaveBeenCalledWith(undefined, 2026, 7)
    expect(screen.getByLabelText('Food, ₹480, 100% of this month, 2 expenses')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('names the month when nothing is spent yet', async () => {
    jest.mocked(fetchCategoryTotals).mockResolvedValue([])
    await renderScreen()

    expect(screen.getByText('No expenses yet in August')).toBeTruthy()
  })

  it('offers Try again when loading fails, and loads again', async () => {
    jest.mocked(fetchCategoryTotals).mockRejectedValueOnce(new Error('disk')).mockResolvedValue([food])
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(screen.getByTestId('categories-row-0')).toBeTruthy()
  })
})
