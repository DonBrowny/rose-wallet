import type { Category } from '@/db/schema'
import { RECENT_EXPENSES_QUERY_KEY } from '@/hooks/use-get-recent-expenses'
import { getEntryCategories } from '@/services/database/categories-repository'
import { saveTypedExpense, type SavedTypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState, Keyboard } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'
import { ManualEntryScreen } from './manual-entry-screen'

const mockRouter = { back: jest.fn(), dismissTo: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/transaction-ingest/save-typed-expense')

const CATEGORIES: Category[] = [
  { id: 7, name: 'Food & dining', parentId: null, isFavorite: true, icon: 'utensils', colorSlot: 0 },
  { id: 9, name: 'Pets', parentId: null, isFavorite: false, icon: null, colorSlot: 8 },
]
const NOW = new Date(2026, 11, 21, 14, 9)

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  hideToast()
  jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setImmediate', 'queueMicrotask', 'nextTick'] })
  jest.mocked(getEntryCategories).mockResolvedValue(CATEGORIES)
  jest.mocked(saveTypedExpense).mockResolvedValue({ id: 1, savedAs: null })
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => {
  queryClient.clear()
  jest.useRealTimers()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <ManualEntryScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await waitFor(() => expect(queryClient.isFetching()).toBe(0))
  // React Query tells the screen in a timer of its own, after the fetch.
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

async function save() {
  await press('Save expense')
  await act(async () => {})
}

describe('ManualEntryScreen', () => {
  it('saves what was typed, at the time of Save, then goes Home and says so', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()

    for (const key of ['1', '2', '0', 'Decimal point', '5']) await press(key)
    await press('Pets')
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Dog food')
    await save()

    expect(saveTypedExpense).toHaveBeenCalledWith(undefined, {
      amount: 120.5,
      categoryId: 9,
      isCategoryPicked: true,
      name: 'Dog food',
      occurredAt: NOW,
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: RECENT_EXPENSES_QUERY_KEY })
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
    expect(screen.getByText('Expense saved')).toBeTruthy()
    // A second tap while the screen leaves does not save it again.
    expect(screen.getByRole('button', { name: 'Save expense' })).toBeDisabled()
  })

  it('starts on the first category, and needs only an amount', async () => {
    await renderScreen()
    expect(screen.getByRole('button', { name: 'Food & dining' })).toBeSelected()

    await press('5')
    await save()

    expect(saveTypedExpense).toHaveBeenCalledWith(undefined, {
      amount: 5,
      categoryId: 7,
      isCategoryPicked: false,
      name: '',
      occurredAt: NOW,
    })
  })

  it('saves without a category when they cannot be read', async () => {
    jest.mocked(getEntryCategories).mockRejectedValue(new Error('locked'))
    await renderScreen()

    await press('5')
    await save()

    expect(saveTypedExpense).toHaveBeenCalledWith(undefined, expect.objectContaining({ categoryId: null }))
  })

  it('stays, with everything typed, when the save fails, and can try again', async () => {
    jest.mocked(saveTypedExpense).mockRejectedValueOnce(new Error('disk full'))
    const dismiss = jest.spyOn(Keyboard, 'dismiss')
    await renderScreen()

    await press('5')
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Chai')
    await save()

    expect(screen.getByText('Couldn’t save the expense')).toBeTruthy()
    expect(dismiss).toHaveBeenCalled()
    expect(mockRouter.dismissTo).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Amount, ₹5')).toBeTruthy()
    expect(screen.getByDisplayValue('Chai')).toBeTruthy()

    await save()
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Expense saved', () => Promise.resolve({ id: 1, savedAs: null })],
    ['Expense saved under Swiggy', () => Promise.resolve({ id: 1, savedAs: 'Swiggy' })],
    ['Couldn’t save the expense', () => Promise.reject(new Error('disk full'))],
  ] as [string, () => Promise<SavedTypedExpense>][])(
    'says "%s" even when the user left during the save, and stays where they went',
    async (message, finish) => {
      let release = () => {}
      const saving = new Promise<void>((resolve) => (release = resolve))
      jest.mocked(saveTypedExpense).mockImplementationOnce(() => saving.then(finish))
      const app = (isOpen: boolean) => (
        <QueryClientProvider client={queryClient}>
          {isOpen ? <ManualEntryScreen /> : null}
          <ToastHost />
        </QueryClientProvider>
      )
      const { rerender } = await render(app(true))
      await press('5')
      await save()

      await rerender(app(false))
      await act(async () => release())

      expect(await screen.findByText(message)).toBeTruthy()
      expect(mockRouter.dismissTo).not.toHaveBeenCalled()
    }
  )

  it("hides the keypad while the phone's keyboard is up", async () => {
    await renderScreen()
    const listener = (event: string) =>
      jest.mocked(KeyboardEvents.addListener).mock.calls.find(([name]) => name === event)?.[1] as () => void

    await act(() => listener('keyboardWillShow')())
    expect(screen.queryByTestId('keypad')).toBeNull()
    await act(() => listener('keyboardWillHide')())
    expect(screen.getByTestId('keypad')).toBeTruthy()
  })

  it("closes the phone's keyboard with a tap on the amount", async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss')
    await renderScreen()
    const show = jest.mocked(KeyboardEvents.addListener).mock.calls.find(([name]) => name === 'keyboardWillShow')?.[1]
    await act(() => (show as () => void)())

    await press('Amount, ₹0')
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  it('keeps the time under the amount up to date while the screen is open', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    await renderScreen()
    await press('5')
    expect(screen.getByText('Today · 2:09 PM')).toBeTruthy()

    jest.setSystemTime(new Date(2026, 11, 21, 14, 10))
    await act(() => listen.mock.calls.forEach(([, listener]) => listener('active')))
    expect(screen.getByText('Today · 2:10 PM')).toBeTruthy()
  })

  it('says it will be saved now, and saves it with the time of Save', async () => {
    await renderScreen()
    await press('5')
    expect(screen.getByText('Today · 2:09 PM')).toBeTruthy()

    const later = new Date(2026, 11, 21, 14, 12)
    jest.setSystemTime(later)
    await save()

    expect(saveTypedExpense).toHaveBeenCalledWith(undefined, expect.objectContaining({ occurredAt: later }))
  })

  it('goes back without saving', async () => {
    await renderScreen()
    await press('5')
    await press('Back')

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(saveTypedExpense).not.toHaveBeenCalled()
  })
})
