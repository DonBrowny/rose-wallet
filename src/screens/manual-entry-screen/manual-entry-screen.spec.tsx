import type { Category } from '@/db/schema'
import { getEntryCategories } from '@/services/database/categories-repository'
import { saveTypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Keyboard } from 'react-native'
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
  jest.mocked(saveTypedExpense).mockResolvedValue(1)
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
      name: 'Dog food',
      occurredAt: NOW,
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)')
    expect(screen.getByText('Expense saved')).toBeTruthy()
    // A second tap while the screen leaves does not save it again.
    expect(screen.getByRole('button', { name: 'Save expense' })).toBeDisabled()
  })

  it('starts on the first category, and needs only an amount', async () => {
    await renderScreen()
    expect(screen.getByRole('button', { name: 'Food & dining' })).toBeSelected()

    await press('5')
    await save()

    expect(saveTypedExpense).toHaveBeenCalledWith(undefined, { amount: 5, categoryId: 7, name: '', occurredAt: NOW })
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

  it("hides the keypad while the phone's keyboard is up", async () => {
    await renderScreen()
    const listener = (event: string) =>
      jest.mocked(KeyboardEvents.addListener).mock.calls.find(([name]) => name === event)?.[1] as () => void

    await act(() => listener('keyboardWillShow')())
    expect(screen.queryByTestId('keypad')).toBeNull()
    await act(() => listener('keyboardWillHide')())
    expect(screen.getByTestId('keypad')).toBeTruthy()
  })

  it('goes back without saving', async () => {
    await renderScreen()
    await press('5')
    await press('Back')

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(saveTypedExpense).not.toHaveBeenCalled()
  })
})
