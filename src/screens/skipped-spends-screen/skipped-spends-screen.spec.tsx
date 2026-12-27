import { categories, merchants, smsMessages, transactions } from '@/db/schema'
import { storeSms } from '@/services/database/sms-messages-repository'
import { fetchReviewQueue } from '@/services/sms-parsing/review-queue'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { settle } from '@/test-utils/settle'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { SkippedSpendsScreen } from './skipped-spends-screen'

// The list on a real database, from the messages the user skipped.
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

let local: LocalSqliteDb
let dbFile: string
let queryClient: QueryClient

// Synthetic messages only.
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on ICICI Bank Card XX0000 on 01-Dec-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
const skipped = (body: string, minutesAgo: number) =>
  storeSms([{ sender: 'AD-HDFCBK-S', body, date: Date.now() - minutesAgo * 60_000 }], 'skipped')

beforeEach(async () => {
  jest.clearAllMocks()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Other' }])
  await local.db.insert(merchants).values({ name: 'Swiggy', chosenCategoryId: 1 })
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
})

afterEach(() => {
  queryClient.clear()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
  jest.restoreAllMocks()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SkippedSpendsScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}
const rows = () =>
  screen.queryAllByRole('button', { name: /^Bring back / }).map(({ props }) => props.accessibilityLabel as string)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

it('lists them newest first, under the names and categories of the review, and brings one back', async () => {
  await skipped(card('263.00', 'SWIGGY'), 9)
  await skipped(card('480.50', 'NEW SHOP'), 3)
  await renderScreen()
  expect(rows()).toEqual(['Bring back NEW SHOP, ₹480.50', 'Bring back Swiggy, ₹263'])
  expect(screen.getByLabelText(/^NEW SHOP, ₹480.50, Other, /)).toBeTruthy()
  expect(screen.getByLabelText(/^Swiggy, ₹263, Food, /)).toBeTruthy()

  await press('Bring back Swiggy, ₹263')
  await settle()
  expect(rows()).toEqual(['Bring back NEW SHOP, ₹480.50'])
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Swiggy, ₹263, waits for review again')
  expect(await fetchReviewQueue()).toMatchObject([{ amount: 263 }])
  expect(await local.db.select().from(smsMessages)).toMatchObject([
    { matchStatus: 'unmatched', takenBack: true },
    { matchStatus: 'skipped', takenBack: false },
  ])
  expect(await local.db.select().from(transactions)).toEqual([])
})

it('says so once the last one was brought back, and leads to the review', async () => {
  await skipped(card('263.00', 'SWIGGY'), 9)
  await renderScreen()
  await press('Bring back Swiggy, ₹263')
  await settle()
  expect(screen.getByText('Nothing skipped')).toBeTruthy()
  await press('Back to review')
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(shared)/add-expense')
})

it('keeps the row when it cannot be brought back, and says so', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  await skipped(card('263.00', 'SWIGGY'), 9)
  await renderScreen()
  jest.spyOn(local.db, 'update').mockImplementationOnce(() => {
    throw new Error('disk I/O error')
  })
  await press('Bring back Swiggy, ₹263')
  await settle()
  expect(screen.getByText('Couldn’t bring it back')).toBeTruthy()
  expect(rows()).toEqual(['Bring back Swiggy, ₹263'])
  expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalledWith(expect.stringContaining('again'))

  await press('Bring back Swiggy, ₹263')
  await settle()
  expect(rows()).toEqual([])
})
