import { fetchExpensesByMonth } from '@/services/database/transactions-repository'
import { fetchReviewQueue, type QueuedSpend } from '@/services/sms-parsing/review-queue'
import { scanMessages } from '@/services/sms-parsing/scan-messages'
import type { Expense } from '@/types/expense'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AllExpensesScreen, monthFromParams } from './all-expenses-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }
let mockParams: { year?: string; month?: string } = {}

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/sms-parsing/review-queue', () => ({ fetchReviewQueue: jest.fn() }))
jest.mock('@/services/sms-parsing/scan-messages', () => ({ scanMessages: jest.fn() }))

function expense(id: number, amount: number, occurredAt: Date): Expense {
  return {
    id,
    amount,
    merchantName: `Merchant ${id}`,
    categoryName: 'Food',
    categoryIcon: 'utensils',
    categoryColorSlot: 0,
    occurredAt,
    source: 'sms',
  }
}

let queryClient: QueryClient

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 7, 18, 9, 30) })
  jest.clearAllMocks()
  jest.mocked(fetchReviewQueue).mockResolvedValue([])
  jest.mocked(scanMessages).mockResolvedValue({ inbox: 'read', hasAdded: false })
  mockParams = {}
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  jest.useRealTimers()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <AllExpensesScreen />
    </QueryClientProvider>,
    { wrapper: GestureHandlerRootView }
  )
  await act(() => jest.advanceTimersByTimeAsync(10))
}

describe('monthFromParams', () => {
  it('reads a month from a link', () => {
    expect(monthFromParams({ year: '2025', month: '11' })).toEqual({ year: 2025, month: 11 })
    expect(monthFromParams({ year: '2026', month: '0' })).toEqual({ year: 2026, month: 0 })
  })

  it('is null for a missing or wrong month', () => {
    expect(monthFromParams({})).toBeNull()
    expect(monthFromParams({ year: '2026' })).toBeNull()
    expect(monthFromParams({ year: '2026', month: '12' })).toBeNull()
    expect(monthFromParams({ year: 'x', month: '3' })).toBeNull()
  })
})

describe('AllExpensesScreen', () => {
  it("opens on this month, grouped by day with each day's total", async () => {
    jest
      .mocked(fetchExpensesByMonth)
      .mockResolvedValue([
        expense(1, 480, new Date(2026, 7, 18, 9)),
        expense(2, 265, new Date(2026, 7, 18, 8)),
        expense(3, 2140, new Date(2026, 7, 17, 12)),
      ])
    await renderScreen()

    expect(fetchExpensesByMonth).toHaveBeenCalledWith(undefined, 2026, 7)
    expect(screen.getByRole('header', { name: 'August expenses' })).toBeTruthy()
    expect(screen.getByLabelText('Today, ₹745')).toBeTruthy()
    expect(screen.getByLabelText('Yesterday, ₹2,140')).toBeTruthy()
  })

  it('opens the month a link asks for', async () => {
    mockParams = { year: '2025', month: '11' }
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([expense(1, 900, new Date(2025, 11, 24, 10))])
    await renderScreen()

    expect(fetchExpensesByMonth).toHaveBeenCalledWith(undefined, 2025, 11)
    expect(screen.getByRole('header', { name: 'December 2025 expenses' })).toBeTruthy()
    expect(screen.getByLabelText('Wed, 24 Dec, ₹900')).toBeTruthy()
  })

  it('opens an expense from its row, and goes back', async () => {
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([expense(7, 480, new Date(2026, 7, 18, 9))])
    await renderScreen()

    await fireEvent.press(screen.getByTestId('expenses-row-0'))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/expense/[id]', params: { id: 7 } })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('says when this month has no expenses yet, and when a past month had none', async () => {
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([])
    await renderScreen()
    expect(screen.getByText('No expenses yet in August')).toBeTruthy()

    mockParams = { year: '2026', month: '6' }
    await renderScreen()
    expect(screen.getByText('No expenses in July')).toBeTruthy()
  })

  it('offers Try again when loading fails, and loads again', async () => {
    jest.mocked(fetchExpensesByMonth).mockRejectedValueOnce(new Error('disk')).mockResolvedValue([])
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(screen.getByText('No expenses yet in August')).toBeTruthy()
  })

  it.each([
    ['Type it in', '/(shared)/manual-entry'],
    ['Scan messages', '/(shared)/add-expense'],
    ['Import a statement', '/(shared)/import-statement'],
  ])('opens %s from the add sheet and closes the sheet', async (option, href) => {
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([])
    await renderScreen()

    await fireEvent.press(screen.getByTestId('expenses-add'))
    await fireEvent.press(screen.getByText(option))

    expect(mockRouter.push).toHaveBeenCalledWith(href)
    expect(screen.queryByText(option)).toBeNull()
    // Only "Scan messages" reads the phone's messages.
    expect(scanMessages).toHaveBeenCalledTimes(option === 'Scan messages' ? 1 : 0)
  })

  it('says on the add sheet how many spends wait', async () => {
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([])
    jest.mocked(fetchReviewQueue).mockResolvedValue([{}, {}] as QueuedSpend[])
    await renderScreen()
    await fireEvent.press(screen.getByTestId('expenses-add'))
    expect(screen.getByRole('button', { name: 'Scan messages, 2 waiting for review' })).toBeTruthy()
  })
})
