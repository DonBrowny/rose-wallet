import {
  categories,
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  screenshots,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import { RECENT_EXPENSES_QUERY_KEY } from '@/hooks/use-get-recent-expenses'
import * as aliasesRepository from '@/services/database/merchant-aliases-repository'
import { fetchMerchantOverviews } from '@/services/database/merchant-overviews-repository'
import { getExpenseStats } from '@/services/database/transactions-repository'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import { countReceipts, insertReceipt } from '@/services/database/receipts-repository'
import { fetchScreenshot } from '@/services/screenshots/screenshots'
import * as rememberName from '@/services/shared-payment/remember-name'
import * as roseShare from '@/services/share/rose-share'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import { talkBackStops } from '@/test-utils/talkback'
import { writtenReading, type WrittenLine } from '@/test-utils/written-reading'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReadImage } from '@/types/read-image'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { eq } from 'drizzle-orm'
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { readFileSync } from 'fs'
import { ShareScreen } from './share-screen'
import { UNANSWERED_FOR } from './untouched-sheet'

// A shared image, from its text to what is in the database, through the sheet. Replaced are the phone's parts only: the
// text reader, whose readings are those of the made-up receipts, and the window.
jest.mock('@/services/share/rose-share')
jest.mock('@/services/image-reader/image-reader')
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('rose-sms-reader', () => ({}))
// Its own spec is that of the sheet.
jest.mock('@/hooks/use-tap-pause', () => ({ TAP_PAUSE: 400, useTapPause: () => () => true }))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const share = jest.mocked(roseShare)
/** One image shared alone. */
const ALONE = { position: 1, count: 1, shared: 1 }

// The library's Jest mock draws a sheet where it stands and not in its host, so inside what an open sheet hides.
beforeAll(() => configure({ defaultIncludeHiddenElements: true }))

/** Google Pay, ₹1,375 to Meenakshi Sundaram, on 17 Nov 2026. Rose is sure of it. */
const SURE = reading('rose-test-gpay-person')
const SURE_REFERENCE = '609218852764'
/** Google Pay, ₹45 to a book house. Rose is sure of it too. */
const SURE_TOO = reading('rose-test-gpay-business')
/** BHIM, ₹315 to Raghunathan. Rose is not sure of the amount. */
const UNSURE = reading('rose-test-bhim-person')
const [FOOD, SHOPPING] = [1, 2]
const PAID = new Date(2026, 10, 17, 11, 52)

function reading(name: string): ReadImage {
  return JSON.parse(readFileSync(`tools/read-image/readings/${name}.json`, 'utf8'))
}

/** A receipt of no app Rose knows. */
function written(...more: WrittenLine[]) {
  return writtenReading([
    { text: 'To Meenakshi Sundaram', y: 400 },
    { text: '17 Nov 2026, 11:52 am', y: 1000 },
    { text: 'UPI reference number', y: 1300, x: 100 },
    { text: SURE_REFERENCE, y: 1360, x: 100 },
    ...more,
  ])
}

let dbFile: string
let local: LocalSqliteDb
let client: QueryClient
let warn: jest.SpyInstance
let goBack: () => void
let shareAgain: () => void

/** Android's word on the window: false once something covers it. */
let isInFront = true
const setInFront = (value: boolean) => {
  isInFront = value
}

beforeEach(async () => {
  jest.clearAllMocks()
  setInFront(true)
  resetPhone()
  storage.clearAll()
  storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
  setEncryptionSecret(generateSecret())
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  share.getSharedImage.mockResolvedValue({ id: 'first', uri: 'file:///shared', ...ALONE })
  // What the copy of the image goes through is in leave-after-add.spec.tsx.
  share.keepSharedImage.mockReturnValue(() => {})
  share.isSheetInFront.mockImplementation(() => isInFront)
  const onShare = new Set<() => void>()
  shareAgain = () => onShare.forEach((listener) => listener())
  share.onShareEvent.mockImplementation((event, listener) => {
    if (event === 'onBack') goBack = listener
    if (event === 'onShare') onShare.add(listener)
    return () => onShare.delete(listener)
  })
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 }))
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([
    { id: FOOD, name: 'Food' },
    { id: SHOPPING, name: 'Shopping' },
  ])
})

afterEach(() => {
  client.clear()
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

/** Meenakshi Sundaram is always Food. */
async function knowMerchant() {
  await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
  await local.db
    .insert(transactions)
    .values([1, 2, 3].map((id) => expense({ id, amount: id * 10, occurredAt: old(id) })))
}
const old = (months: number) => new Date(2026, 9 - months, 3)
const expense = (row: Partial<NewTransaction>): NewTransaction => ({
  amount: 1375,
  type: 'debit',
  merchantId: 1,
  categoryId: FOOD,
  source: 'manual',
  occurredAt: PAID,
  updatedAt: PAID,
  ...row,
})

async function everything() {
  const { db } = local
  return {
    transactions: await db.select().from(transactions),
    merchants: await db.select().from(merchants),
    names: await db.select().from(merchantAliases),
    rejected: await db.select().from(merchantAliasRejections),
    learned: await db.select().from(merchantCategoryGroups),
    screenshots: await db.select().from(screenshots),
    files: phoneFiles(),
    stats: await getExpenseStats(db),
  }
}

/** Another app shares an image with this text. Resolves once the sheet says what becomes of it. */
async function shareImage(image: ReadImage | Error, title?: string) {
  if (image instanceof Error) jest.mocked(readText).mockRejectedValue(image)
  else jest.mocked(readText).mockResolvedValue(image)
  await render(
    <QueryClientProvider client={client}>
      <ShareScreen start={{ status: 'ready' }} />
    </QueryClientProvider>
  )
  if (title) await sheetSays(title)
}

const sheetSays = (title: string) => waitFor(() => expect(screen.getByRole('header', { name: title })).toBeTruthy())
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const closed = () => waitFor(() => expect(share.nextShare.mock.calls).toEqual([['first']]))
const newest = async () => (await local.db.select().from(transactions)).at(-1)!
const heard = () => talkBackStops(screen.container).map(({ name }) => name)
/** Holds the next call of a mock back until it is let go. */
function hold<T>(mock: jest.Mock, value: T) {
  let letGo = () => {}
  const reached = new Promise<void>((arrived) => {
    mock.mockImplementationOnce(() => {
      arrived()
      return new Promise<T>((resolve) => (letGo = () => resolve(value)))
    })
  })
  return { reached, letGo: () => letGo() }
}

/** A copy of the shared image, as the module makes it. */
const copyOf = () => shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 })()
/** Lets what is under way end. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)))

describe('Added', () => {
  beforeEach(knowMerchant)

  it('is one new expense with its screenshot, and Undo leaves everything as before', async () => {
    const before = await everything()
    await shareImage(SURE, 'Added')

    expect(heard().slice(0, 4)).toEqual(['Added', '₹1,375', 'Meenakshi Sundaram', 'Tue, 17 Nov 2026 · 11:52 AM'])
    expect(screen.getByRole('button', { name: 'Category, Food, Your usual for this merchant' })).toBeTruthy()
    const { stats, transactions: rows, merchants, names, learned } = await everything()
    expect(stats.count).toBe(before.stats.count + 1)
    expect(rows.at(-1)).toMatchObject({
      amount: 1375,
      source: 'screenshot',
      refNumber: SURE_REFERENCE,
      bank: 'Axis Bank',
      account: '4321',
      occurredAt: PAID,
      merchantId: 1,
      categoryId: FOOD,
    })
    expect({ merchants, names, learned }).toEqual({
      merchants: before.merchants,
      names: before.names,
      learned: before.learned,
    })
    expect((await fetchScreenshot(local.db, rows.at(-1)!.id))?.reading.amount).toBe(1375)
    expect(share.nextShare).not.toHaveBeenCalled()

    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('Undo takes the receipt along that the user put with it in Rose meanwhile', async () => {
    await shareImage(SURE, 'Added')
    const { id } = (await newest())!
    const file = { kind: 'photo', width: 3, height: 4, pageCount: 1, name: null, addedAt: new Date() } as const
    await insertReceipt(local.db, id, { ...file, file: 'a', previewFile: 'b' })
    expect(await countReceipts(local.db, [id])).toBe(1)

    await press('Undo')
    await closed()
    expect(await countReceipts(local.db, [id])).toBe(0)
  })

  it('Change files it elsewhere, and Rose learns nothing from it', async () => {
    await shareImage(SURE, 'Added')
    await press('Category, Food, Your usual for this merchant')
    await fireEvent.press(await screen.findByTestId(`recategorise-option-${SHOPPING}`))
    await press('Move to Shopping')

    expect(await screen.findByRole('button', { name: 'Category, Shopping' })).toBeTruthy()
    expect(await newest()).toMatchObject({ categoryId: SHOPPING })
    expect((await everything()).learned).toEqual([])
    await press('Done')
    await closed()
    expect((await everything()).stats.count).toBe(4)
  })

  it('shows in Rose at once, open behind the other app', async () => {
    const read = jest.fn(async () => 'read')
    client.setQueryDefaults(RECENT_EXPENSES_QUERY_KEY, { queryFn: read })
    await client.fetchQuery({ queryKey: RECENT_EXPENSES_QUERY_KEY, gcTime: Infinity })
    await shareImage(SURE, 'Added')
    await waitFor(() => expect(client.getQueryState(RECENT_EXPENSES_QUERY_KEY)?.isInvalidated).toBe(true))
  })
})

describe('Check and add', () => {
  it('makes the merchant, remembers a picked category for it, and Undo takes all of it back', async () => {
    const before = await everything()
    await shareImage(UNSURE, 'Check and add')
    expect(heard()[1]).toBe('₹315, Raghunathan')
    expect(screen.getByLabelText('Merchant · new to Rose').props.value).toBe('Raghunathan')
    expect((await everything()).stats.count).toBe(0)

    await press('Shopping')
    await press('Add')
    await sheetSays('Added')
    expect(screen.getByRole('button', { name: 'Category, Shopping' })).toBeTruthy()
    const { merchants: made, learned, names } = await everything()
    expect(made).toMatchObject([{ name: 'Raghunathan' }])
    expect(names).toMatchObject([{ aliasKey: 'raghunathan', merchantId: made[0].id }])
    expect(learned).toMatchObject([{ merchantId: made[0].id, categoryId: SHOPPING }])
    expect(await newest()).toMatchObject({ amount: 315, merchantId: made[0].id, refNumber: '63517240988' })

    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('is uncategorized without a category', async () => {
    await shareImage(UNSURE, 'Check and add')
    await press('Add')
    await sheetSays('Added')
    expect(screen.getByRole('button', { name: 'Category, Uncategorized' })).toBeTruthy()
    expect(await newest()).toMatchObject({ categoryId: null })
    expect((await everything()).learned).toEqual([])
  })

  it('adds what the user typed over it, under the merchant that has that name', async () => {
    await knowMerchant()
    await shareImage(UNSURE, 'Check and add')
    await press('Edit amount')
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '350')
    await fireEvent.changeText(screen.getByLabelText('Merchant · new to Rose'), 'meenakshi sundaram')
    expect(screen.getByLabelText('Merchant')).toBeTruthy()
    await press('Add')
    await sheetSays('Added')
    expect(screen.getByText('Meenakshi Sundaram')).toBeTruthy()
    expect(await newest()).toMatchObject({ amount: 350, merchantId: 1 })
    expect((await everything()).merchants).toHaveLength(1)
  })

  it('takes a category from the full list, also one that is made there', async () => {
    await shareImage(UNSURE, 'Check and add')
    await press('All categories')
    await fireEvent.press(await screen.findByTestId('recategorise-new'))
    await fireEvent.changeText(screen.getByTestId('recategorise-name-input'), 'Temple')
    await press('Create and use')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Temple' })).toBeSelected())
    await press('Add')
    await sheetSays('Added')
    expect(screen.getByRole('button', { name: 'Category, Temple' })).toBeTruthy()
  })

  it('asks when the amount the user typed makes it one that may be there', async () => {
    await knowMerchant()
    await local.db.insert(transactions).values(expense({ id: 9, amount: 350, occurredAt: new Date(2026, 10, 17) }))
    await shareImage(UNSURE, 'Check and add')
    await press('Edit amount')
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '350')
    await press('Add')
    await sheetSays('Already recorded?')
    // It was checked already: Add as new adds it.
    await press('Add as new')
    await sheetSays('Added')
    expect(await newest()).toMatchObject({ amount: 350, source: 'screenshot' })
  })

  it('saves today’s date when none was read', async () => {
    const lines = written({ text: '₹480', y: 600, height: 110 }).lines.filter(({ text }) => !text.includes('2026'))
    await shareImage({ ...SURE, lines }, 'Check and add')
    expect(screen.getByText('Rose couldn’t read the date, so it will be today’s.')).toBeTruthy()
    await press('Add')
    await sheetSays('Added')
    expect((await newest()).occurredAt!.toDateString()).toBe(new Date().toDateString())
  })

  it('says when it could not be saved, and saves it the next time', async () => {
    const before = await everything()
    await shareImage(UNSURE, 'Check and add')
    const shrink = jest.mocked(shrinkImage).getMockImplementation()!
    jest.mocked(shrinkImage).mockRejectedValue(new Error('ENOSPC'))
    await press('Add')
    expect(await screen.findByText('Couldn’t save it. Try again.')).toBeTruthy()
    expect(await everything()).toEqual(before)

    jest.mocked(shrinkImage).mockImplementation(shrink)
    await press('Add')
    await sheetSays('Added')
    expect(screen.queryByText('Couldn’t save it. Try again.')).toBeNull()
  })
})

describe('a name the user corrected', () => {
  const OFFER = 'Always use Temple Flowers for Raghunathan?'
  const YES = 'Yes, always use Temple Flowers'
  const REMEMBERED = 'Rose now uses Temple Flowers for Raghunathan.'
  const nameField = () => screen.getByTestId('screenshot-merchant')

  /** Shares the receipt to Raghunathan, and adds it under another name. */
  async function addAs(name: string, image = UNSURE) {
    await shareImage(image, 'Check and add')
    await fireEvent.changeText(nameField(), name)
    await press('Add')
    await sheetSays('Added')
  }
  /** The same shop's next receipt: another payment of that day. */
  const next = (): ReadImage => JSON.parse(JSON.stringify(UNSURE).replaceAll('63517240988', '63517240911'))
  const aliases = async () => (await everything()).names.map(({ aliasKey }) => aliasKey)

  it('is there in the next receipt once Rose remembers it, and in Settings › Merchants', async () => {
    await addAs('Temple Flowers')
    expect(await aliases()).toEqual(['temple flowers'])
    // After what was added, before the screenshot and the buttons.
    expect(heard().slice(2, 7)).toEqual(['Temple Flowers', expect.any(String), 'Category, Uncategorized', OFFER, YES])

    await press(YES)
    expect(await screen.findByText(REMEMBERED)).toBeTruthy()
    expect(screen.queryByRole('button', { name: YES })).toBeNull()
    expect(await fetchMerchantOverviews(local.db)).toMatchObject([
      { name: 'Temple Flowers', otherNames: ['raghunathan'], count: 1 },
    ])
    await press('Done')
    await closed()
    await screen.unmount()

    await shareImage(next(), 'Check and add')
    expect(nameField().props.value).toBe('Temple Flowers')
    expect(screen.getByLabelText('Merchant')).toBeTruthy()
    await press('Add')
    await sheetSays('Added')
    expect(screen.queryByText(/^Always use/)).toBeNull()
    expect((await everything()).merchants).toHaveLength(1)
  })

  it('stays as it is when nobody answers', async () => {
    await addAs('Temple Flowers')
    await press('Done')
    await closed()
    await screen.unmount()
    expect(await aliases()).toEqual(['temple flowers'])
    await shareImage(next(), 'Check and add')
    expect(nameField().props.value).toBe('Raghunathan')
  })

  it.each([
    ['was not changed', 'Raghunathan'],
    ['has only other capitals and spaces', 'RAGHUNATHAN '],
    ['was taken out', ''],
    ['is Unknown', 'Unknown'],
    ['has a number that Rose leaves out', 'Temple Flowers 12345678'],
  ])('is not asked about when it %s', async (_, name) => {
    await addAs(name)
    expect(screen.queryByText(/^Always use/)).toBeNull()
  })

  it('is not asked about when the receipt has no name', async () => {
    const lines = written({ text: '₹480', y: 600, height: 110 }).lines.filter(({ text }) => !text.startsWith('To '))
    await addAs('Temple Flowers', { ...SURE, lines })
    expect(screen.queryByText(/^Always use/)).toBeNull()
  })

  it('is not asked about when the name on the receipt is another merchant’s: nothing moves', async () => {
    await local.db.insert(merchants).values({ id: 7, name: 'Raghu' })
    await local.db.insert(merchantAliases).values({ aliasKey: 'raghunathan', merchantId: 7 })
    await addAs('Temple Flowers')
    expect(screen.queryByText(/^Always use/)).toBeNull()
    expect((await everything()).names).toContainEqual(
      expect.objectContaining({ aliasKey: 'raghunathan', merchantId: 7 })
    )
  })

  it.each([
    ['before Yes', false],
    ['after Yes', true],
  ])('goes with the expense on Undo %s, with the merchant that was made for it', async (_, isYes) => {
    const before = await everything()
    await addAs('Temple Flowers')
    if (isYes) {
      await press(YES)
      await screen.findByText(REMEMBERED)
    }
    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('goes on Undo from a merchant that was there, which keeps its other names', async () => {
    await local.db.insert(merchants).values({ id: 7, name: 'Temple Flowers' })
    await local.db.insert(merchantAliases).values([
      { aliasKey: 'temple flowers', merchantId: 7 },
      { aliasKey: 'tf stall', merchantId: 7 },
    ])
    const before = await everything()
    await addAs('tf stall')
    await press(YES)
    await screen.findByText(REMEMBERED)
    expect(await aliases()).toEqual(['temple flowers', 'tf stall', 'raghunathan'])
    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('stays remembered after Change, and goes on Undo then too', async () => {
    const before = await everything()
    await addAs('Temple Flowers')
    await press(YES)
    await screen.findByText(REMEMBERED)
    await press('Category, Uncategorized')
    await fireEvent.press(await screen.findByTestId(`recategorise-option-${SHOPPING}`))
    await press('Move to Shopping')
    expect(await screen.findByRole('button', { name: 'Category, Shopping' })).toBeTruthy()
    expect(screen.getByText(REMEMBERED)).toBeTruthy()
    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('can still be remembered after Change', async () => {
    await addAs('Temple Flowers')
    await press('Category, Uncategorized')
    await fireEvent.press(await screen.findByTestId(`recategorise-option-${SHOPPING}`))
    await press('Move to Shopping')
    await screen.findByRole('button', { name: 'Category, Shopping' })
    await press(YES)
    expect(await screen.findByText(REMEMBERED)).toBeTruthy()
    expect(await newest()).toMatchObject({ categoryId: SHOPPING })
  })

  /** Holds the write of Yes back, and says how often it was asked for. */
  function holdYes() {
    const original = aliasesRepository.addMerchantAlias
    const add = jest.spyOn(aliasesRepository, 'addMerchantAlias')
    let letGo = () => {}
    const reached = new Promise<void>((arrived) => {
      add.mockImplementationOnce(async (...args) => {
        arrived()
        await new Promise<void>((resolve) => (letGo = resolve))
        return original(...args)
      })
    })
    return { add, reached, letGo: () => letGo() }
  }

  it('is saved once for two quick taps, and Undo waits for it', async () => {
    const before = await everything()
    await addAs('Temple Flowers')
    const yes = holdYes()
    await press(YES)
    await act(async () => yes.reached)
    expect(screen.getByRole('button', { name: YES })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    await press(YES)
    await press('Undo')
    yes.letGo()
    await screen.findByText(REMEMBERED)
    expect(yes.add).toHaveBeenCalledTimes(1)
    expect((await everything()).stats.count).toBe(1)

    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('is still saved when the user is done before it was', async () => {
    await addAs('Temple Flowers')
    const yes = holdYes()
    await press(YES)
    await act(async () => yes.reached)
    await press('Done')
    expect(share.nextShare).not.toHaveBeenCalled()
    yes.letGo()
    await closed()
    expect(await aliases()).toEqual(['temple flowers', 'raghunathan'])
  })

  it('is not remembered when another merchant has got it meanwhile, and the sheet says so', async () => {
    await addAs('Temple Flowers')
    await local.db.insert(merchants).values({ id: 90, name: 'Raghunathan' })
    const before = await everything()
    await press(YES)
    expect(await screen.findByText(/^Rose didn’t remember Raghunathan/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: YES })).toBeNull()
    expect(await everything()).toEqual(before)
  })

  it('says when it could not be saved, keeps the expense, and saves it the next time', async () => {
    await addAs('Temple Flowers')
    jest.spyOn(aliasesRepository, 'addMerchantAlias').mockRejectedValueOnce(new Error('disk full'))
    await press(YES)
    expect(await screen.findByText('Couldn’t remember the name. Try again.')).toBeTruthy()
    expect((await everything()).stats.count).toBe(1)
    await press(YES)
    expect(await screen.findByText(REMEMBERED)).toBeTruthy()
    expect(screen.queryByText('Couldn’t remember the name. Try again.')).toBeNull()
  })

  it('is no reason to say that the expense was not saved, when it can’t be looked up', async () => {
    jest.spyOn(rememberName, 'findNameOffer').mockRejectedValue(new Error('disk full'))
    await addAs('Temple Flowers')
    expect(screen.queryByText(/^Always use/)).toBeNull()
    expect(screen.queryByText('Couldn’t save it. Try again.')).toBeNull()
    expect((await everything()).stats.count).toBe(1)
  })
})

describe('what is typed while a save is under way', () => {
  it('is not in what the sheet says was added', async () => {
    await shareImage(UNSURE, 'Check and add')
    await press('Edit amount')
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, await copyOf())
    await press('Add')
    await act(async () => image.reached)
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '3159')
    await fireEvent.changeText(screen.getByLabelText('Merchant · new to Rose'), 'Somebody Else')
    image.letGo()

    await sheetSays('Added')
    expect(heard().slice(0, 3)).toEqual(['Added', '₹315', 'Raghunathan'])
    expect(await newest()).toMatchObject({ amount: 315 })
    expect((await everything()).merchants).toMatchObject([{ name: 'Raghunathan' }])
  })

  it('stays in the fields when the save fails', async () => {
    await shareImage(UNSURE, 'Check and add')
    await press('Edit amount')
    jest.mocked(shrinkImage).mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
      throw new Error('ENOSPC')
    })
    await press('Add')
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '316')
    expect(await screen.findByText('Couldn’t save it. Try again.')).toBeTruthy()
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('316')
  })
})

describe('Rose does nothing by itself', () => {
  beforeEach(knowMerchant)

  /** Another image takes the place of the one in the sheet. */
  async function shares(id: string, image: ReadImage = SURE) {
    jest.mocked(readText).mockResolvedValue(image)
    share.getSharedImage.mockResolvedValue({ id, uri: `file:///${id}`, ...ALONE })
    await act(async () => shareAgain())
  }
  const count = async () => (await everything()).stats.count
  /** Rose is sure of SURE_TOO as well: three expenses more. */
  async function knowBookHouse() {
    await local.db.insert(merchants).values({ id: 2, name: 'Sunrise Paper Book House' })
    await local.db
      .insert(transactions)
      .values([4, 5, 6].map((id) => expense({ id, merchantId: 2, amount: id, occurredAt: old(id) })))
  }

  it('in a sheet that took the place of one nobody touched, however often', async () => {
    await knowBookHouse()
    await shareImage(SURE, 'Added')
    expect(await count()).toBe(7)
    for (const id of ['second', 'third']) {
      await shares(id, SURE_TOO)
      await sheetSays('Check and add')
      await settle()
      expect(await count()).toBe(7)
    }

    // The user closes it, and shares it: Rose is as sure of it as it was.
    await press('Cancel')
    await shares('fourth', SURE_TOO)
    await sheetSays('Added')
    expect(await count()).toBe(8)
  })

  it('but shows the payment to check, which the user can still add with one tap', async () => {
    await shareImage(UNSURE, 'Check and add')
    await shares('second')
    await waitFor(() => expect(heard()[1]).toBe('₹1,375, Meenakshi Sundaram'))
    expect(screen.getByRole('header', { name: 'Check and add' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
    expect(await count()).toBe(3)
    await press('Add')
    await sheetSays('Added')
    expect(await newest()).toMatchObject({ amount: 1375, merchantId: 1, categoryId: FOOD })

    // Touched: the next one is the user's again.
    await local.db.delete(transactions).where(eq(transactions.source, 'screenshot'))
    await shares('third')
    await waitFor(() => expect(screen.getByRole('header', { name: 'Added' })).toBeTruthy())
    await waitFor(async () => expect(await count()).toBe(4))
  })

  it('nor does it join a screenshot to an expense there', async () => {
    await local.db.insert(transactions).values(expense({ id: 9, source: 'sms', refNumber: SURE_REFERENCE }))
    const before = await everything()
    await shareImage(UNSURE, 'Check and add')
    await shares('second')
    await waitFor(() => expect(heard()[1]).toBe('₹1,375, Meenakshi Sundaram'))
    expect(await everything()).toEqual(before)
    await press('Add')
    await sheetSays('Already in Rose')
  })

  it('and does again in a sheet that opens after the user closed one', async () => {
    await shareImage(UNSURE, 'Check and add')
    await act(async () => goBack())
    await shares('second')
    await sheetSays('Added')
  })

  describe('after it did, and the window went before the user said anything', () => {
    const realNow = Date.now
    const minutesLater = (minutes: number) =>
      jest.spyOn(Date, 'now').mockImplementation(() => realNow() + minutes * 60_000)
    beforeEach(knowBookHouse)

    it.each([
      ['added the payment', async () => {}, 'Added', 8],
      [
        'gave an expense its screenshot',
        () => local.db.insert(transactions).values(expense({ id: 9, source: 'sms', refNumber: SURE_REFERENCE })),
        'Already in Rose',
        8,
      ],
    ])('when it %s: for some minutes, also in a new process', async (_, prepare, title, after) => {
      await prepare()
      await shareImage(SURE, title)
      await screen.unmount()

      await shareImage(SURE_TOO, 'Check and add')
      await settle()
      expect(await count()).toBe(after - 1)
      // One tap, and the user has been here.
      await press('Add')
      await sheetSays('Added')
      expect(await count()).toBe(after)
      expect(storage.getNumber(MMKV_KEYS.SHARE.UNANSWERED_AT)).toBeUndefined()
    })

    it('and then does again', async () => {
      await shareImage(SURE, 'Added')
      await screen.unmount()
      minutesLater(UNANSWERED_FOR / 60_000 - 1)
      await shareImage(SURE_TOO, 'Check and add')
      await screen.unmount()
      minutesLater(UNANSWERED_FOR / 60_000 + 1)
      await shareImage(SURE_TOO, 'Added')
    })

    it.each([
      ['Done', () => press('Done')],
      ['Undo', () => press('Undo')],
      ['Back', () => act(async () => goBack())],
      ['Change', () => press('Category, Food, Your usual for this merchant')],
    ])('but not when the user tapped %s', async (_, answer) => {
      await shareImage(SURE, 'Added')
      await answer()
      await settle()
      await screen.unmount()
      await shareImage(SURE_TOO, 'Added')
    })

    it('nor when it had only asked', async () => {
      await shareImage(UNSURE, 'Check and add')
      await screen.unmount()
      await shareImage(SURE, 'Added')
    })
  })

  it('while something covers the window', async () => {
    const before = await everything()
    setInFront(false)
    await shareImage(SURE, 'Check and add')
    expect(await everything()).toEqual(before)
    expect(shrinkImage).not.toHaveBeenCalled()

    setInFront(true)
    await press('Add')
    await sheetSays('Added')
  })

  it.each([
    ['while the image is stored', false],
    ['right after the write', true],
  ])('when something covers the window %s', async (_, isLate) => {
    const before = await everything()
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, await copyOf())
    const transaction = local.db.transaction.bind(local.db)
    jest.spyOn(local.db, 'transaction').mockImplementationOnce(async (...args) => {
      const result = await transaction(...(args as Parameters<typeof transaction>))
      if (isLate) setInFront(false)
      return result as never
    })
    await shareImage(SURE)
    await act(async () => image.reached)
    if (!isLate) setInFront(false)
    image.letGo()

    await sheetSays('Check and add')
    await waitFor(async () => expect(await everything()).toEqual(before))
  })
})

it('falls back to Check and add when what Rose adds by itself cannot be saved', async () => {
  await knowMerchant()
  jest.mocked(shrinkImage).mockRejectedValue(new Error('ENOSPC'))
  await shareImage(SURE, 'Check and add')
  expect(screen.getByText('Couldn’t save it. Try again.')).toBeTruthy()
  expect((await everything()).stats.count).toBe(3)
})

describe('Already in Rose', () => {
  beforeEach(async () => {
    await knowMerchant()
    await local.db
      .insert(transactions)
      .values(expense({ id: 9, source: 'sms', refNumber: SURE_REFERENCE, bank: 'HDFC' }))
  })

  it('gives the expense the screenshot and what is blank in it, and Undo takes both off', async () => {
    const before = await everything()
    await shareImage(SURE, 'Already in Rose')
    expect(heard()[1]).toMatch(/^The bank’s SMS brought this payment\./)
    expect(screen.getByLabelText(/^Meenakshi Sundaram, ₹1,375, Read from SMS/)).toBeTruthy()
    expect((await everything()).stats).toEqual(before.stats)
    expect(await newest()).toMatchObject({ bank: 'HDFC', account: '4321' })
    expect(await fetchScreenshot(local.db, 9)).not.toBeNull()

    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('changes nothing for the same screenshot again, and has no Undo', async () => {
    await shareImage(SURE, 'Already in Rose')
    await press('Done')
    await closed()
    await screen.unmount()
    const before = await everything()

    await shareImage(SURE, 'Already in Rose')
    expect(screen.getByText(/^This payment has a screenshot already, so nothing changed\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(await everything()).toEqual(before)
  })
})

describe('Already recorded?', () => {
  beforeEach(async () => {
    await knowMerchant()
    await local.db.insert(merchants).values({ id: 2, name: 'Lamps for the hall' })
    await local.db.insert(transactions).values(expense({ id: 9, merchantId: 2, categoryId: SHOPPING }))
  })

  it('Same expense gives it the screenshot, and keeps what the line says', async () => {
    const before = await everything()
    await shareImage(SURE, 'Already recorded?')
    expect(screen.getByTestId('screenshot-same-line')).toHaveTextContent(
      'Same expense keeps “Lamps for the hall” under Shopping, and adds the screenshot to it.'
    )
    expect(await everything()).toEqual(before)

    await press('Same expense')
    await sheetSays('Already in Rose')
    expect(screen.getByText(/^You typed this payment in\./)).toBeTruthy()
    expect(await newest()).toMatchObject({ id: 9, merchantId: 2, categoryId: SHOPPING, refNumber: SURE_REFERENCE })
    expect((await everything()).stats).toEqual(before.stats)

    await press('Undo')
    await closed()
    expect(await everything()).toEqual(before)
  })

  it('Add as new goes on to Added when Rose is sure of the rest', async () => {
    await shareImage(SURE, 'Already recorded?')
    await press('Add as new')
    await sheetSays('Added')
    expect((await everything()).stats.count).toBe(5)
    expect(await newest()).toMatchObject({ source: 'screenshot', merchantId: 1 })
  })

  it('an answer counts for nothing once another expense is the match', async () => {
    await shareImage(SURE, 'Already recorded?')
    await local.db.insert(transactions).values(expense({ id: 10, source: 'sms', refNumber: SURE_REFERENCE }))
    await press('Same expense')
    await sheetSays('Already in Rose')
    expect(screen.getByText(/^The bank’s SMS brought this payment\./)).toBeTruthy()
    expect(await local.db.select().from(screenshots)).toMatchObject([{ transactionId: 10 }])
  })

  it('leaves one the user deleted as it is, and keeps nothing', async () => {
    await local.db.update(transactions).set({ deletedAt: PAID })
    const before = await everything()
    await shareImage(SURE, 'Already recorded?')
    expect(screen.getByLabelText(/^Deleted in Rose: Lamps for the hall/)).toBeTruthy()
    await press('Leave it deleted')
    await closed()
    expect(await everything()).toEqual(before)
  })
})

describe('How much was it?', () => {
  const UNREAD = written({ text: 'Completed', y: 900 })

  it('looks for the payment in Rose once an amount is typed', async () => {
    await knowMerchant()
    await local.db.insert(transactions).values(expense({ id: 9, refNumber: SURE_REFERENCE }))
    await shareImage(UNREAD, 'How much was it?')
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '1375')
    await press('Add')
    await sheetSays('Already in Rose')
    expect(await fetchScreenshot(local.db, 9)).not.toBeNull()
  })

  it('goes on to Check and add with what is not sure, and adds it from there', async () => {
    await shareImage(UNREAD, 'How much was it?')
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '1375')
    await press('Add')
    await sheetSays('Check and add')
    expect(heard()[1]).toBe('₹1,375, Meenakshi Sundaram')
    expect((await everything()).stats.count).toBe(0)
    await press('Add')
    await sheetSays('Added')
    expect(await newest()).toMatchObject({ amount: 1375 })
  })
})

describe('Nothing to add', () => {
  const AMOUNT = { text: '₹1,375', y: 600, height: 110 }

  it('for a payment that failed: nothing is kept, and Add anyway goes to Check and add', async () => {
    const before = await everything()
    await shareImage(written(AMOUNT, { text: 'Failed', y: 900 }), 'Nothing to add')
    expect(screen.getByTestId('screenshot-read-part-mark-status')).toBeTruthy()
    expect(screen.queryByTestId('screenshot-read-part-mark-amount')).toBeNull()
    expect(await everything()).toEqual(before)

    await press('Add anyway')
    await sheetSays('Check and add')
    expect(screen.getByTestId('screenshot-read-part-mark-amount')).toBeTruthy()
    await press('Add')
    await sheetSays('Added')
    expect(await newest()).toMatchObject({ amount: 1375, refNumber: SURE_REFERENCE })
  })

  it('has the amount to type after Add anyway, when none was read', async () => {
    await shareImage(written({ text: 'Failed', y: 900 }), 'Nothing to add')
    await press('Add anyway')
    await sheetSays('Check and add')
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('')
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  })

  it.each([
    ['no payment', { ...SURE, lines: [] }, 'Rose found no payment in this image. The image wasn’t kept.'],
    [
      'an image that could not be read',
      new ImageReadError('READ_FAILED', 'cut short'),
      'Rose couldn’t read this image, so it wasn’t kept. Try sharing the payment again.',
    ],
  ])('for %s, with only Close', async (_, image, text) => {
    await shareImage(image, 'Nothing to add')
    expect(heard()).toEqual(['Nothing to add', text, 'Close'])
    await press('Close')
    await closed()
    expect(phoneFiles()).toEqual([])
  })
})

describe('leaving', () => {
  const leave = {
    'taps Cancel': () => press('Cancel'),
    'goes Back': () => act(async () => goBack()),
    'goes to the home screen': () => screen.unmount(),
  }

  beforeEach(knowMerchant)

  it.each(Object.entries(leave))('adds nothing when the user %s while the image is read', async (_, go) => {
    const before = await everything()
    const text = hold(jest.mocked(readText) as jest.Mock, SURE)
    await shareImage(SURE)
    await text.reached
    await go()
    text.letGo()
    await settle()
    expect(await everything()).toEqual(before)
    expect(shrinkImage).not.toHaveBeenCalled()
  })

  it.each(Object.entries(leave))('adds nothing when the user %s while Rose adds it', async (_, go) => {
    const before = await everything()
    const copy = await copyOf()
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, copy)
    await shareImage(SURE)
    await act(async () => image.reached)
    await go()
    image.letGo()
    await settle()
    expect(await everything()).toEqual(before)
  })

  it('takes back what was added at that very moment: the user saw nothing of it', async () => {
    const before = await everything()
    const copy = await copyOf()
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, copy)
    const transaction = local.db.transaction.bind(local.db)
    jest.spyOn(local.db, 'transaction').mockImplementationOnce(async (...args) => {
      const result = await transaction(...(args as Parameters<typeof transaction>))
      goBack()
      return result as never
    })
    await shareImage(SURE)
    await act(async () => image.reached)
    image.letGo()
    await settle()
    expect(screen.queryByText('Added')).toBeNull()
    expect(local.db.transaction).toHaveBeenCalledTimes(2)
    expect(await everything()).toEqual(before)
  })

  it('goes on with an Add of the user, and closes the window once the image is stored', async () => {
    const copy = await copyOf()
    await shareImage(UNSURE, 'Check and add')
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, copy)
    await press('Add')
    await act(async () => image.reached)
    await act(async () => goBack())
    expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
    expect(share.nextShare).not.toHaveBeenCalled()

    image.letGo()
    await settle()
    await closed()
    expect(await newest()).toMatchObject({ amount: 315, source: 'screenshot' })
  })

  it('but not after Cancel', async () => {
    const before = await everything()
    const copy = await copyOf()
    await shareImage(UNSURE, 'Check and add')
    const image = hold(jest.mocked(shrinkImage) as jest.Mock, copy)
    await press('Add')
    await act(async () => image.reached)
    await press('Cancel')
    await closed()
    image.letGo()
    await settle()
    expect(await everything()).toEqual(before)
  })
})

it('Back closes the categories first, then the sheet', async () => {
  await shareImage(UNSURE, 'Check and add')
  await press('All categories')
  expect(await screen.findByText('Choose a category')).toBeTruthy()
  // One sheet at a time.
  expect(screen.queryByText('Check and add')).toBeNull()
  // Also at once, while the other sheet is still on its way down: BottomSheet brings that one back.
  await act(async () => goBack())
  expect(screen.queryByText('Choose a category')).toBeNull()
  expect(screen.getByRole('header', { name: 'Check and add' })).toBeTruthy()
  expect(share.nextShare).not.toHaveBeenCalled()
  await act(async () => goBack())
  await closed()
})

it('says why when what Rose knows could not be read', async () => {
  jest.spyOn(local.db, 'select').mockImplementation(() => {
    throw new Error('disk full')
  })
  await shareImage(SURE, 'Something went wrong')
  expect(screen.getByText('disk full')).toBeTruthy()
  expect(warn).toHaveBeenCalled()
})
