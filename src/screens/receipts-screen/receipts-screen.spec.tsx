import { categories, merchants, receipts, transactions } from '@/db/schema'
import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { ExpenseDetailScreen } from '@/screens/expense-detail-screen/expense-detail-screen'
import { ExpenseEditScreen } from '@/screens/expense-edit-screen/expense-edit-screen'
import { ReceiptScreen } from '@/screens/receipt-screen/receipt-screen'
import * as transactionsRepository from '@/services/database/transactions-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { checkFile } from '@/services/receipts/check-file'
import { chooseFiles } from '@/services/receipts/choose-files'
import { keepCheckedFile } from '@/services/receipts/receipts'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone } from '@/test-utils/phone-files'
import { takenPhoto, workWithPapers } from '@/test-utils/receipt-papers'
import { talkBackStops } from '@/test-utils/talkback'
import { hideToast, TOAST_ACTION_DURATION, ToastHost } from '@/ui/molecules/toast/toast-host'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { eq } from 'drizzle-orm'
import { router, Stack } from 'expo-router'
import { renderRouter, testRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { ReceiptsScreen } from './receipts-screen'

// Settings › Receipts with the screens it leads to, under their real paths, on a real database and with real files. Only
// the picker and what draws an image are stand-ins.
let mockDb: LocalSqliteDb['db']
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
jest.mock('@/services/screenshots/screenshots', () => ({
  ...jest.requireActual('@/services/screenshots/screenshots'),
  fetchScreenshot: async () => null,
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/rose-sealed-files')
jest.mock('@/services/receipts/check-file', () => ({ checkFile: jest.fn() }))
jest.mock('@/services/receipts/choose-files', () => ({ chooseFiles: jest.fn() }))
jest.mock('@/services/receipts/take-photo', () => ({ hasCamera: () => true, takePhoto: jest.fn() }))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }))

const OLD = 3
let dbFile: string
let local: LocalSqliteDb
let queryClient: QueryClient

/** renderRouter has Jest's own timers, on which TanStack Query tells of what has changed. */
async function settle(ms = 40) {
  for (let turn = 0; turn < 8; turn++) await act(() => jest.advanceTimersByTimeAsync(ms / 8))
}
async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}
const back = async () => {
  await act(() => router.back())
  await settle()
}

const expense = (id: number, occurredAt: Date, more: Partial<typeof transactions.$inferInsert> = {}) => ({
  id,
  amount: id * 100,
  currency: 'INR',
  type: 'debit' as const,
  merchantId: 1,
  categoryId: 1,
  occurredAt,
  source: 'manual' as const,
  ...more,
})
async function keep(...ids: number[]) {
  for (const id of ids) expect((await keepCheckedFile(local.db, id, takenPhoto())).status).toBe('kept')
}

beforeEach(async () => {
  // Until renderRouter: storing a receipt waits for real ones.
  jest.useRealTimers()
  resetPhone()
  setEncryptionSecret(generateSecret())
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  jest.mocked(checkFile).mockImplementation(async () => takenPhoto())
  queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([
    { id: 1, name: 'Shopping' },
    { id: 2, name: 'Health' },
  ])
  await local.db.insert(merchants).values({ id: 1, name: 'Kaveri Electronics' })
  await local.db.insert(transactions).values([
    expense(1, new Date(2026, 11, 12, 10)),
    expense(2, new Date(2026, 8, 21, 10)),
    // Long out of History.
    expense(OLD, new Date(2024, 11, 5, 10)),
    expense(4, new Date(2026, 11, 13, 10)),
  ])
})

afterEach(async () => {
  await act(() => hideToast())
  await settle()
  queryClient.clear()
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

function App() {
  return (
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <Stack />
        <ToastHost />
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}

const keptFiles = () => phoneFiles().filter((file) => file.includes('no_backup/receipts/'))

async function openList() {
  const app = await renderRouter(
    {
      _layout: { default: App, unstable_settings: { anchor: 'index' } },
      index: () => <Text>Home</Text>,
      '(shared)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(shared)/settings/index': () => <Text>Settings</Text>,
      '(shared)/settings/receipts': ReceiptsScreen,
      '(shared)/expense/[id]/index': ExpenseDetailScreen,
      '(shared)/expense/[id]/edit': ExpenseEditScreen,
      '(shared)/expense/[id]/receipt/[receiptId]': ReceiptScreen,
    },
    { initialUrl: '/settings/receipts' }
  )
  await settle()
  return app
}

/** The list as TalkBack reads it, without its bar and its note. */
const listed = () =>
  talkBackStops(screen.container)
    .map(({ name }) => name)
    .filter((name) => /receipts?$|^[A-Z][a-z]+ \d{4}$/.test(name))

async function openOldOne() {
  const app = await openList()
  await press(/^Kaveri Electronics, ₹300,/)
  // As long as nobody could have meant the place to add.
  await settle(TAP_PAUSE + 100)
  expect(app.getPathname()).toBe(`/expense/${OLD}`)
  return app
}

describe('the list', () => {
  it('has every expense with a receipt, the latest first, under its month, however old', async () => {
    await keep(1, 1, 2, OLD)
    await openList()

    expect(listed()).toEqual([
      'December 2026',
      'Kaveri Electronics, ₹100, Typed in, 12 Dec · 2 receipts',
      'September 2026',
      'Kaveri Electronics, ₹200, Typed in, 21 Sep · 1 receipt',
      'December 2024',
      'Kaveri Electronics, ₹300, Typed in, 5 Dec · 1 receipt',
    ])
  })

  it('has one of a day that is still to come first, and of two on one day the later one', async () => {
    await local.db.insert(transactions).values([
      expense(5, new Date(2031, 0, 2, 10)),
      expense(6, new Date(2026, 11, 12, 18)),
      // At the same moment as the one before.
      expense(7, new Date(2026, 11, 12, 18)),
    ])
    await keep(1, 5, 6, 7)
    await openList()

    expect(listed()).toEqual([
      'January 2031',
      'Kaveri Electronics, ₹500, Typed in, 2 Jan · 1 receipt',
      'December 2026',
      'Kaveri Electronics, ₹700, Typed in, 12 Dec · 1 receipt',
      'Kaveri Electronics, ₹600, Typed in, 12 Dec · 1 receipt',
      'Kaveri Electronics, ₹100, Typed in, 12 Dec · 1 receipt',
    ])
  })

  it('leaves out the deleted ones, and reads no file', async () => {
    await keep(1, 2)
    await transactionsRepository.deleteTransaction(local.db, 2)
    resetPhone()
    await openList()

    expect(listed()).toEqual(['December 2026', 'Kaveri Electronics, ₹100, Typed in, 12 Dec · 1 receipt'])
  })

  it('takes 300 of them in one query', async () => {
    const many = Array.from({ length: 300 }, (_, index) => expense(100 + index, new Date(2026, 11 - index, 3)))
    await local.db.insert(transactions).values(many)
    await local.db.insert(receipts).values(
      many.map(({ id }) => ({
        transactionId: id,
        position: 1,
        kind: 'photo' as const,
        file: `file-${id}`,
        previewFile: `small-${id}`,
        width: 3,
        height: 4,
        pageCount: 1,
        addedAt: new Date(),
      }))
    )
    const fetchAll = jest.spyOn(transactionsRepository, 'fetchExpensesWithReceipts')
    await openList()

    expect(fetchAll).toHaveBeenCalledTimes(1)
    expect(await fetchAll.mock.results[0].value).toHaveLength(300)
    expect(listed()[0]).toBe('December 2026')
  })

  it('says so when it can’t be read, and Try again reads it', async () => {
    await keep(1)
    jest.spyOn(transactionsRepository, 'fetchExpensesWithReceipts').mockRejectedValueOnce(new Error('disk'))
    await openList()
    expect(screen.getByText('Something went wrong')).toBeOnTheScreen()

    await press('Try again')
    expect(listed()).toHaveLength(2)
  })

  it('opens one expense on a double tap', async () => {
    await keep(1)
    const app = await openList()
    const row = screen.getByRole('button', { name: /^Kaveri/ })
    await fireEvent.press(row)
    await fireEvent.press(row)
    await settle()

    expect(app.getPathname()).toBe('/expense/1')
    await back()
    expect(app.getPathname()).toBe('/settings/receipts')
  })
})

describe('an expense of two years ago', () => {
  beforeEach(() => keep(1, OLD))

  it('opens with its receipts, and Back leads to the list, Settings and Home', async () => {
    const app = await openOldOne()
    expect(screen.getByLabelText('₹300')).toBeOnTheScreen()
    expect(screen.getByText(/5 Dec 2024/)).toBeOnTheScreen()

    await press('Receipt, photo')
    expect(app.getPathname()).toMatch(/^\/expense\/3\/receipt\/\d+$/)
    expect(screen.getByLabelText(/^Receipt, a photo, added/)).toBeOnTheScreen()

    for (const path of ['/expense/3', '/settings/receipts', '/settings', '/']) {
      await back()
      expect(app.getPathname()).toBe(path)
    }
    expect(testRouter.canGoBack()).toBe(false)
  })

  it('can be edited, and the list shows the change', async () => {
    const app = await openOldOne()
    await press('Edit')
    expect(app.getPathname()).toBe('/expense/3/edit')
    await fireEvent.changeText(screen.getByTestId('edit-amount'), '345')
    await fireEvent.press(screen.getByTestId('edit-save'))
    await settle()

    expect(app.getPathname()).toBe('/expense/3')
    await back()
    expect(listed().at(-1)).toBe('Kaveri Electronics, ₹345, Typed in, 5 Dec · 1 receipt')
  })

  it('can be moved to another category', async () => {
    await openOldOne()
    await press('Recategorise')
    await fireEvent.press(screen.getByTestId('recategorise-option-2'))
    await settle()
    await fireEvent.press(screen.getByTestId('recategorise-move'))
    await settle()

    const [row] = await local.db.select().from(transactions).where(eq(transactions.id, OLD))
    expect(row.categoryId).toBe(2)
  })

  it('leaves the list when it is deleted, and Undo brings it back with its receipt', async () => {
    const app = await openOldOne()
    await press('Delete expense')
    expect(screen.getByText(/, and its receipt is deleted with it\.$/)).toBeOnTheScreen()
    await press('Delete')
    expect(app.getPathname()).toBe('/settings/receipts')
    expect(listed()).toHaveLength(2)

    await press('Undo')
    expect(listed().at(-1)).toBe('Kaveri Electronics, ₹300, Typed in, 5 Dec · 1 receipt')
    await settle(TOAST_ACTION_DURATION * 2)
    expect(keptFiles()).toHaveLength(4)
  })

  it('stays away without Undo, and its files go', async () => {
    await openOldOne()
    await press('Delete expense')
    await press('Delete')
    await settle(TOAST_ACTION_DURATION * 2)

    expect(listed()).toHaveLength(2)
    expect(keptFiles()).toHaveLength(2)
  })

  it('leaves the list with its last receipt', async () => {
    const app = await openOldOne()
    await press('Receipt, photo')
    await fireEvent.press(screen.getByTestId('receipt-remove'))
    await settle()
    await press('Remove')
    expect(app.getPathname()).toBe('/expense/3')

    await back()
    expect(listed()).toEqual(['December 2026', 'Kaveri Electronics, ₹100, Typed in, 12 Dec · 1 receipt'])
  })

  it('takes one more, and the list under it counts it', async () => {
    await openOldOne()
    jest
      .mocked(chooseFiles)
      .mockResolvedValueOnce({ files: [{ uri: 'content://back.jpg', name: 'back.jpg' }], leftOut: 0 })
    await press(/^Add a receipt/)
    await press('Choose files')
    await settle(400)
    expect(screen.getByRole('header', { name: 'Receipts, 2 of 5' })).toBeOnTheScreen()

    await back()
    expect(listed().at(-1)).toBe('Kaveri Electronics, ₹300, Typed in, 5 Dec · 2 receipts')
  })
})
