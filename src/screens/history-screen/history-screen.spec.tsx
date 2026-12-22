import { fetchMonthlyTotals } from '@/services/database/transactions-repository'
import { exportExpensesCsv } from '@/services/export/export-expenses-csv'
import type { MonthTotal } from '@/types/expense'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { HistoryScreen } from './history-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/export/export-expenses-csv', () => ({ exportExpensesCsv: jest.fn() }))

const NOW = new Date(2026, 0, 18, 9, 30)
const MONTHS: MonthTotal[] = [
  { year: 2025, month: 11, total: 52000, count: 40 },
  { year: 2026, month: 0, total: 1000, count: 3 },
]

let queryClient: QueryClient

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.clearAllMocks()
  storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 50000)
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  storage.remove(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)
  queryClient.clear()
  jest.useRealTimers()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <HistoryScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await act(() => jest.advanceTimersByTimeAsync(10))
}

describe('HistoryScreen', () => {
  it("shows the last six months from the database against today's budget", async () => {
    jest.mocked(fetchMonthlyTotals).mockResolvedValue(MONTHS)
    await renderScreen()

    expect(fetchMonthlyTotals).toHaveBeenCalledWith(undefined, NOW, 6)
    expect(screen.getByLabelText('December 2025, ₹52,000 of ₹50,000, 40 expenses · over by ₹2,000')).toBeTruthy()
  })

  it("opens a month's expenses, in the year before too, and goes back", async () => {
    jest.mocked(fetchMonthlyTotals).mockResolvedValue(MONTHS)
    await renderScreen()

    await fireEvent.press(screen.getByTestId('history-month-0'))
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/(shared)/expenses',
      params: { year: 2025, month: 11 },
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('works without a budget', async () => {
    storage.remove(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)
    jest.mocked(fetchMonthlyTotals).mockResolvedValue(MONTHS)
    await renderScreen()

    expect(screen.getByLabelText('December 2025, ₹52,000, 40 expenses')).toBeTruthy()
  })

  it('offers Try again when loading fails, and loads again', async () => {
    jest.mocked(fetchMonthlyTotals).mockRejectedValueOnce(new Error('disk')).mockResolvedValue(MONTHS)
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(screen.getByTestId('history-month-1')).toBeTruthy()
  })

  it('exports every expense from the link, and says how many rows went out', async () => {
    jest.mocked(fetchMonthlyTotals).mockResolvedValue(MONTHS)
    jest.mocked(exportExpensesCsv).mockResolvedValue(48)
    await renderScreen()

    await fireEvent.press(screen.getByTestId('history-note-link'))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(exportExpensesCsv).toHaveBeenCalledWith(undefined, expect.any(Date))
    expect(screen.getByLabelText('Exported 48 rows as CSV')).toBeTruthy()
  })

  it('says plainly when the export fails', async () => {
    jest.mocked(fetchMonthlyTotals).mockResolvedValue(MONTHS)
    jest.mocked(exportExpensesCsv).mockRejectedValue(new Error('disk full'))
    await renderScreen()

    await fireEvent.press(screen.getByTestId('history-note-link'))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(screen.getByLabelText('Couldn’t export your expenses. Try again.')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Export as CSV$/ })).toBeTruthy()
  })
})
