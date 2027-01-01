import { categories, merchants, screenshots, transactions, type NewTransaction } from '@/db/schema'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import { finishWindow, pressBack, resetShareWindow, shareImage, shareImages } from '@/test-utils/share-window'
import { talkBackStops } from '@/test-utils/talkback'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReadImage } from '@/types/read-image'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { existsSync, readFileSync } from 'fs'
import { AppState } from 'react-native'
import { ShareScreen } from './share-screen'

// Several screenshots shared at once (#285): one sheet after another in the same window, each read only once it is in
// front. The window is that of share-window.ts, which copies every image at once and deletes the copies as
// ShareActivity.kt and SharedImage.kt do.
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: () => jest.requireActual('@/test-utils/share-window').shareModule,
}))
jest.mock('expo-router', () => ({ useIsFocused: () => true }))
jest.mock('@/services/image-reader/image-reader')
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/hooks/use-tap-pause', () => ({ TAP_PAUSE: 400, useTapPause: () => () => true }))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

beforeAll(() => configure({ defaultIncludeHiddenElements: true }))

const reading = (name: string): ReadImage => JSON.parse(readFileSync(`tools/read-image/readings/${name}.json`, 'utf8'))
/** ₹1,375 to Meenakshi Sundaram, whom Rose knows: added by itself. */
const SURE = reading('rose-test-gpay-person')
/** ₹45 to a book house, which Rose knows too in some tests. */
const SURE_TOO = reading('rose-test-gpay-business')
/** ₹315 to Raghunathan. Rose is not sure of the amount. */
const UNSURE = reading('rose-test-bhim-person')
/** An image with no payment in it. */
const NO_PAYMENT: ReadImage = { ...SURE, lines: [] }
const PAID = new Date(2026, 10, 17, 11, 52)

let dbFile: string
let local: LocalSqliteDb
let client: QueryClient

const recorded = (row: Partial<NewTransaction>): NewTransaction => ({
  amount: 1375,
  type: 'debit',
  merchantId: 1,
  categoryId: 1,
  source: 'manual',
  occurredAt: PAID,
  updatedAt: PAID,
  ...row,
})

beforeEach(async () => {
  jest.clearAllMocks()
  AppState.currentState = 'active'
  resetPhone()
  resetShareWindow()
  storage.clearAll()
  storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
  setEncryptionSecret(generateSecret())
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.mocked(shrinkImage).mockImplementation(shrinkFile)
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ id: 1, name: 'Food' }])
  // Rose knows Meenakshi Sundaram: three expenses of Food.
  await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
  await local.db
    .insert(transactions)
    .values([1, 2, 3].map((id) => recorded({ id, amount: id * 10, occurredAt: new Date(2026, 9 - id, 3) })))
})

afterEach(() => {
  client.clear()
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

const shrink = shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 })
/** The native reader: it needs the file. */
async function shrinkFile(uri: string) {
  if (!existsSync(uri.replace('file://', ''))) throw new Error('The file is gone')
  return shrink()
}

/** What each image of the share holds, by its id. */
function holding(readings: Record<string, ReadImage>) {
  jest.mocked(readText).mockImplementation(async (uri) => readings[uri.split('/').at(-1)!])
}
/** The images Rose has read so far, by their id. */
const read = () => jest.mocked(readText).mock.calls.map(([uri]) => uri.split('/').at(-1))

async function openSheet() {
  await render(
    <QueryClientProvider client={client}>
      <ShareScreen start={{ status: 'ready' }} />
    </QueryClientProvider>
  )
}

const sheetSays = (title: string) => waitFor(() => expect(screen.getByRole('header', { name: title })).toBeTruthy())
const labelSays = (label: string) => waitFor(() => expect(screen.getByRole('header', { name: label })).toBeTruthy())
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)))
const heard = () => talkBackStops(screen.container).map(({ name }) => name)
const copies = () => phoneFiles().filter((file) => file.startsWith('no_backup/shared-images/'))
const added = async () => (await local.db.select().from(transactions)).filter((row) => row.source === 'screenshot')
const kept = () => local.db.select().from(screenshots)

/** Rose is sure of SURE_TOO as well. */
async function knowBookHouse() {
  await local.db.insert(merchants).values({ id: 2, name: 'Sunrise Paper Book House' })
  await local.db
    .insert(transactions)
    .values([4, 5, 6].map((id) => recorded({ id, merchantId: 2, amount: id, occurredAt: new Date(2026, 9 - id, 3) })))
}

/** Android closes the window first. That the app is not in front, and the unmount, reach JavaScript after it. */
async function goHome() {
  finishWindow()
  AppState.currentState = 'background'
  await screen.unmount()
}

it('shows three one after the other, in their order; one with no payment says so, and two expenses are added', async () => {
  holding({ a: SURE, b: NO_PAYMENT, c: UNSURE })
  shareImages(['a', 'b', 'c'])
  // Each is copied as soon as the share arrives.
  expect(copies()).toHaveLength(3)
  await openSheet()

  await sheetSays('Added')
  expect(heard().slice(0, 2)).toEqual(['Screenshot 1 of 3', 'Added'])
  await press('Done')

  await labelSays('Screenshot 2 of 3')
  await sheetSays('Nothing to add')
  await press('Close')

  await labelSays('Screenshot 3 of 3')
  await sheetSays('Check and add')
  await press('Add')
  await sheetSays('Added')
  await press('Done')
  await settle()

  expect((await added()).map(({ amount }) => amount)).toEqual([1375, 315])
  expect(await kept()).toHaveLength(2)
  expect(read()).toEqual(['a', 'b', 'c'])
  expect(copies()).toEqual([])
})

it('leaves one expense and no copy of any image when the user goes home at the second', async () => {
  holding({ a: SURE, b: UNSURE, c: SURE })
  shareImages(['a', 'b', 'c'])
  await openSheet()
  await sheetSays('Added')
  await press('Done')
  await labelSays('Screenshot 2 of 3')
  await sheetSays('Check and add')

  await goHome()
  await settle()

  expect(await added()).toHaveLength(1)
  expect(read()).toEqual(['a', 'b'])
  expect(copies()).toEqual([])
})

it('reads nothing of the second before the first sheet is answered, and adds by itself again after the answer', async () => {
  await knowBookHouse()
  holding({ a: UNSURE, b: SURE_TOO })
  shareImages(['a', 'b'])
  await openSheet()
  await sheetSays('Check and add')
  await settle()
  expect(read()).toEqual(['a'])
  expect(await added()).toEqual([])

  // Cancel answers it: the user has seen a sheet of the share and said something.
  await press('Cancel')
  await labelSays('Screenshot 2 of 2')
  await sheetSays('Added')
  expect((await added()).map(({ amount }) => amount)).toEqual([45])
})

it('adds nothing by itself in the next sheet when the first was not answered and another share came', async () => {
  await knowBookHouse()
  holding({ a: SURE, b: SURE_TOO, x: SURE_TOO })
  shareImages(['a', 'b'])
  await openSheet()
  await sheetSays('Added')

  // Another app shares while "Added" is open: nobody has answered it.
  await act(async () => shareImage('x'))
  await sheetSays('Check and add')
  await settle()
  expect(await added()).toHaveLength(1)
  // The share took the place of all of the first, also of the image that was not reached.
  expect(copies()).toEqual(['no_backup/shared-images/x'])
})

describe('every answer goes on to the next', () => {
  const answers: [string, string, () => Promise<unknown>][] = [
    ['Done', 'Added', () => press('Done')],
    ['Undo', 'Added', () => press('Undo')],
    ['Android’s Back', 'Added', () => act(async () => pressBack())],
  ]

  it.each(answers)('%s', async (_, title, answer) => {
    holding({ a: SURE, b: UNSURE })
    shareImages(['a', 'b'])
    await openSheet()
    await sheetSays(title)
    await answer()
    await labelSays('Screenshot 2 of 2')
    await sheetSays('Check and add')
    // The first image's copy went with its sheet.
    await waitFor(() => expect(copies()).toEqual(['no_backup/shared-images/b']))
  })

  it('Cancel while the image is read', async () => {
    let letRead = () => {}
    jest
      .mocked(readText)
      .mockImplementationOnce(() => new Promise((resolve) => (letRead = () => resolve(SURE))))
      .mockResolvedValue(UNSURE)
    shareImages(['a', 'b'])
    await openSheet()
    await sheetSays('Reading the screenshot')
    await press('Cancel')
    await labelSays('Screenshot 2 of 2')
    letRead()
    await settle()
    expect(await added()).toEqual([])
  })
})

it('says which one it could not open, and goes on to the others', async () => {
  holding({ a: UNSURE, c: UNSURE })
  shareImages(['a', 'b', 'c'], { unopened: ['b'] })
  await openSheet()
  await sheetSays('Check and add')
  await press('Cancel')

  await sheetSays('Couldn’t open the screenshot')
  expect(heard().slice(0, 2)).toEqual(['Screenshot 2 of 3', 'Couldn’t open the screenshot'])
  await press('Close')

  await labelSays('Screenshot 3 of 3')
  await sheetSays('Check and add')
  expect(read()).toEqual(['a', 'c'])
})

it('says on the first sheet that only the first ten of more are read, and not on the next', async () => {
  const ids = Array.from({ length: 10 }, (_, index) => `image-${index + 1}`)
  holding(Object.fromEntries(ids.map((id) => [id, UNSURE])))
  shareImages(ids, { shared: 14 })
  await openSheet()
  await sheetSays('Check and add')
  expect(heard().slice(0, 3)).toEqual(['Screenshot 1 of 10', 'Check and add', 'Only the first 10 of 14 are read.'])

  await press('Cancel')
  await labelSays('Screenshot 2 of 10')
  expect(screen.queryByText(/Only the first/)).toBeNull()
})

it('ends all of it when Rose is not set up: the next would only say the same', async () => {
  storage.remove(MMKV_KEYS.APP.ONBOARDING_COMPLETED)
  shareImages(['a', 'b'])
  await openSheet()
  await sheetSays('Set up Rose first')
  // The label would say which of two, as if the second could say something else.
  expect(screen.queryByText(/Screenshot \d of/)).toBeNull()

  await press('Close')
  await settle()
  expect(copies()).toEqual([])
  expect(screen.queryByText('Set up Rose first')).toBeNull()
})

it('goes on with an Add of the user who answers it, and the next comes once that is stored', async () => {
  holding({ a: UNSURE, b: UNSURE })
  let letSave = () => {}
  jest.mocked(shrinkImage).mockImplementationOnce(async (uri) => {
    await new Promise<void>((resolve) => (letSave = resolve))
    return shrinkFile(uri)
  })
  shareImages(['a', 'b'])
  await openSheet()
  await sheetSays('Check and add')
  await press('Add')
  await waitFor(() => expect(shrinkImage).toHaveBeenCalled())

  await act(async () => pressBack())
  await settle()
  expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
  expect(copies()).toEqual(['no_backup/shared-images/a', 'no_backup/shared-images/b'])

  letSave()
  await labelSays('Screenshot 2 of 2')
  await settle()
  expect((await added()).map(({ amount }) => amount)).toEqual([315])
  expect(await kept()).toHaveLength(1)
  expect(copies()).toEqual(['no_backup/shared-images/b'])
})
