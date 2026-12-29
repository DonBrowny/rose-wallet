import { categories, merchantAliases, merchants, screenshots, transactions, type NewTransaction } from '@/db/schema'
import { useUnsavedPayments } from '@/hooks/use-unsaved-payments'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import * as remember from '@/services/shared-payment/remember-name'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import { finishWindow, pressBack, resetShareWindow, shareImage } from '@/test-utils/share-window'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReadImage } from '@/types/read-image'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, configure, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import { existsSync, readFileSync } from 'fs'
import { AppState } from 'react-native'
import { ShareScreen } from './share-screen'

// The user taps Add and is gone before the screenshot is stored (#246): the save is held back, the window goes, and only
// then the save goes on. The window is that of share-window.ts, which deletes the image as the native module does.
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
/** ₹315 to Raghunathan. Rose is not sure of the amount. */
const UNSURE = reading('rose-test-bhim-person')
/** ₹1,375 to Meenakshi Sundaram, on 17 Nov 2026. Rose is sure of it. */
const SURE = reading('rose-test-gpay-person')
const PAID = new Date(2026, 10, 17, 11, 52)

let dbFile: string
let local: LocalSqliteDb
let client: QueryClient

beforeEach(async () => {
  AppState.currentState = 'active'
  isOpen = false
  resetPhone()
  resetShareWindow()
  storage.clearAll()
  storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
  setEncryptionSecret(generateSecret())
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ id: 1, name: 'Food' }])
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
  if (!existsSync(uri.replace('file://', ''))) throw new ImageReadError('READ_FAILED', 'The file is gone')
  return shrink()
}

/** Holds each image back, before it is read to be stored, until it is let go. */
function holdSaves() {
  const waiting: (() => void)[] = []
  let isHeld = true
  jest.mocked(shrinkImage).mockImplementation(async (uri) => {
    if (isHeld) await new Promise<void>((resolve) => waiting.push(resolve))
    return shrinkFile(uri)
  })
  return {
    reached: () => waitFor(() => expect(waiting).toHaveLength(1)),
    letGo: () => {
      isHeld = false
      waiting.forEach((resolve) => resolve())
    },
  }
}

async function shares(id: string, image: ReadImage, title: string) {
  jest.mocked(readText).mockResolvedValue(image)
  await act(async () => shareImage(id))
  await openSheet()
  await sheetSays(title)
}

let isOpen: boolean
/** Mounts the window's React root, unless it is there. */
async function openSheet() {
  if (isOpen) return
  isOpen = true
  await render(
    <QueryClientProvider client={client}>
      <ShareScreen start={{ status: 'ready' }} />
    </QueryClientProvider>
  )
}

const sheetSays = (title: string) => waitFor(() => expect(screen.getByRole('header', { name: title })).toBeTruthy())
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)))
const copies = () => phoneFiles().filter((file) => !file.startsWith('no_backup/screenshots/'))
const expenses = () => local.db.select().from(transactions)
const kept = () => local.db.select().from(screenshots)

/** Android closes the window first. That the app is not in front, and the unmount, reach JavaScript after it. */
async function goHome() {
  finishWindow()
  AppState.currentState = 'background'
  await screen.unmount()
  isOpen = false
}

/** Rose's Home, once the user is there. */
async function openRose() {
  AppState.currentState = 'active'
  return renderHook(() => useUnsavedPayments(PAID, true))
}

const recorded = (row: Partial<NewTransaction>): NewTransaction => ({
  id: 9,
  amount: 1375,
  type: 'debit',
  merchantId: 1,
  categoryId: 1,
  source: 'manual',
  occurredAt: PAID,
  updatedAt: PAID,
  ...row,
})

/** The sheet with a question or a payment to check, and the tap that asks Rose to save it. */
const ASKED: [string, () => Promise<void>, before: number, after: number, told: object][] = [
  [
    'Add',
    async () => {
      await shares('first', UNSURE, 'Check and add')
      await press('Add')
    },
    0,
    1,
    { merchant: 'Raghunathan', amount: 315 },
  ],
  [
    'Same expense',
    async () => {
      await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
      await local.db.insert(transactions).values(recorded({}))
      await shares('first', SURE, 'Already recorded?')
      await press('Same expense')
    },
    1,
    1,
    // The expense is there, so Rose must not say that the payment isn't.
    { merchant: 'Meenakshi Sundaram', amount: 1375, isRecorded: true },
  ],
  [
    'Add as new',
    async () => {
      await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
      await local.db
        .insert(transactions)
        .values([
          recorded({}),
          ...[1, 2, 3].map((id) => recorded({ id, amount: id * 10, occurredAt: new Date(2026, 9 - id, 3) })),
        ])
      await shares('first', SURE, 'Already recorded?')
      await press('Add as new')
    },
    4,
    5,
    { merchant: 'Meenakshi Sundaram', amount: 1375 },
  ],
]

describe.each(ASKED)('%s, and the user is gone before the image is stored', (_, ask, before, count, told) => {
  it('to the home screen: it is saved once, with its screenshot, and no copy of the image is left', async () => {
    const save = holdSaves()
    await ask()
    await save.reached()
    await goHome()
    save.letGo()
    await settle()

    expect(await expenses()).toHaveLength(count)
    expect(await kept()).toHaveLength(1)
    expect(copies()).toEqual([])
    const { result } = await openRose()
    expect(result.current.payments).toEqual([])
  })

  it('to another share: both are saved, and the second is read as usual', async () => {
    const save = holdSaves()
    await ask()
    await save.reached()
    await shares('second', reading('rose-test-bhim-shop'), 'Check and add')
    save.letGo()
    await settle()
    expect(await expenses()).toHaveLength(count)
    expect(copies()).toEqual(['no_backup/shared-images/second'])

    await press('Add')
    await sheetSays('Added')
    await press('Done')
    await settle()
    expect(await expenses()).toHaveLength(count + 1)
    expect(await kept()).toHaveLength(2)
    expect(copies()).toEqual([])
  })

  it('and it fails: no copy of the image is left, and Rose says so once, the next time it opens', async () => {
    const save = holdSaves()
    await ask()
    await save.reached()
    await goHome()
    jest.mocked(shrinkImage).mockRejectedValue(new Error('ENOSPC'))
    jest.spyOn(local.db, 'transaction').mockRejectedValue(new Error('ENOSPC'))
    save.letGo()
    await settle()
    expect(await expenses()).toHaveLength(before)
    expect(await kept()).toEqual([])
    expect(phoneFiles()).toEqual([])

    const stored = storage.getString(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS)!
    expect(stored).not.toMatch(/Raghunathan|Meenakshi/)
    const home = await openRose()
    expect(home.result.current.payments).toEqual([{ receipt: expect.any(String), ...told }])
    expect(storage.contains(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS)).toBe(false)
    await act(async () => home.result.current.close(home.result.current.payments[0].receipt))
    expect(home.result.current.payments).toEqual([])
  })
})

/**
 * The window has closed, and Android has not destroyed it yet, which can take some seconds. A window of Rose's is in front
 * again by then, so the app is active.
 */
const CLOSED_NOT_UNMOUNTED: [string, () => void][] = [
  ['Rose itself came to the front', finishWindow],
  [
    'another share opened a window of its own',
    () => {
      finishWindow()
      shareImage('second')
    },
  ],
]

describe('Add, and the sheet has gone', () => {
  const add = async () => {
    const save = holdSaves()
    await shares('first', UNSURE, 'Check and add')
    await press('Add')
    await save.reached()
    return save
  }
  /** The save fails once it goes on. */
  const fail = (save: { letGo: () => void }) => {
    jest.spyOn(local.db, 'transaction').mockRejectedValue(new Error('ENOSPC'))
    save.letGo()
    return settle()
  }
  const isNoted = () => storage.contains(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS)

  it('with Back, and it fails: Rose names the merchant and the amount', async () => {
    const save = await add()
    await act(async () => pressBack())
    await fail(save)
    expect(copies()).toEqual([])
    const { result } = await openRose()
    expect(result.current.payments).toMatchObject([{ merchant: 'Raghunathan', amount: 315 }])
  })

  it('before the window is unmounted, and it fails', async () => {
    const save = await add()
    finishWindow()
    AppState.currentState = 'background'
    await fail(save)
    expect(isNoted()).toBe(true)
    await screen.unmount()
    expect(copies()).toEqual([])
  })

  it.each(CLOSED_NOT_UNMOUNTED)('%s, and it fails before the sheet is unmounted', async (_, come) => {
    const save = await add()
    await act(async () => come())
    await fail(save)
    expect(isNoted()).toBe(true)
  })

  it('for another share, and it fails', async () => {
    const save = await add()
    await shares('second', SURE, 'Check and add')
    await fail(save)
    expect(isNoted()).toBe(true)
  })

  it('and another expense may be it by now: nothing is added, and Rose says so', async () => {
    const save = await add()
    await local.db.insert(merchants).values({ id: 1, name: 'Raghunathan' })
    // Its UPI reference, with another amount.
    await local.db.insert(transactions).values(recorded({ amount: 999, refNumber: '63517240988' }))
    await goHome()
    save.letGo()
    await settle()
    expect(await expenses()).toHaveLength(1)
    expect(await kept()).toEqual([])
    expect(phoneFiles()).toEqual([])
    expect(isNoted()).toBe(true)
  })

  it('and the payment is in Rose by now, but it can’t be given the screenshot: Rose says just that', async () => {
    const save = await add()
    await local.db.insert(merchants).values({ id: 1, name: 'Temple Flowers' })
    await local.db.insert(transactions).values(recorded({ amount: 315, refNumber: '63517240988', source: 'sms' }))
    await goHome()
    await fail(save)
    expect(await expenses()).toHaveLength(1)
    const { result } = await openRose()
    expect(result.current.payments).toMatchObject([{ merchant: 'Temple Flowers', amount: 315, isRecorded: true }])
  })

  it('with Cancel: nothing is added, no copy is left, and nobody is told', async () => {
    const save = await add()
    await press('Cancel')
    save.letGo()
    await settle()
    expect(await expenses()).toEqual([])
    expect(phoneFiles()).toEqual([])
    expect(isNoted()).toBe(false)
  })

  it('but a failure that the sheet shows is not told again', async () => {
    await fail(await add())
    expect(screen.getByText('Couldn’t save it. Try again.')).toBeTruthy()
    expect(isNoted()).toBe(false)
  })

  it('and it failed: once the same receipt is added after all, Rose has nothing to say', async () => {
    const save = await add()
    await goHome()
    await fail(save)
    expect(isNoted()).toBe(true)

    jest.mocked(local.db.transaction).mockRestore()
    AppState.currentState = 'active'
    await shares('again', UNSURE, 'Check and add')
    await press('Add')
    await sheetSays('Added')
    expect(isNoted()).toBe(false)
  })
})

describe('Yes to a corrected name, and the user is gone before it is saved', () => {
  /** Holds the answer back until the user has left; then it goes on, or fails. */
  async function sayYesAndLeave(leave: () => Promise<void>, isFailing = false) {
    const { rememberName } = jest.requireActual<typeof remember>('@/services/shared-payment/remember-name')
    let letGo = () => {}
    const held = new Promise<void>((resolve) => (letGo = resolve))
    jest.spyOn(remember, 'rememberName').mockImplementation(async (...answer) => {
      await held
      if (isFailing) throw new Error('disk full')
      return rememberName(...answer)
    })
    jest.mocked(shrinkImage).mockImplementation(shrinkFile)
    await shares('first', UNSURE, 'Check and add')
    await fireEvent.changeText(screen.getByLabelText('Merchant · new to Rose'), 'Temple Flowers')
    await press('Add')
    await sheetSays('Added')
    await press('Yes, always use Temple Flowers')
    await leave()
    letGo()
    await settle()
  }
  const names = async () => (await local.db.select().from(merchantAliases)).map(({ aliasKey }) => aliasKey).sort()

  it.each([
    ['to the home screen', goHome],
    ['with Back', () => act(async () => pressBack())],
    ['for another share', () => act(async () => shareImage('second'))],
  ])('%s: the name is remembered, and the expense is there once', async (_, leave) => {
    await sayYesAndLeave(leave)
    expect(await names()).toEqual(['raghunathan', 'temple flowers'])
    expect(await expenses()).toHaveLength(1)
    expect(copies().filter((file) => !file.endsWith('/second'))).toEqual([])
  })

  it('and it fails: the payment is saved, so Rose does not say that it isn’t', async () => {
    await sayYesAndLeave(goHome, true)
    expect(await names()).toEqual(['temple flowers'])
    expect(await kept()).toHaveLength(1)
    expect(copies()).toEqual([])
    expect(storage.contains(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS)).toBe(false)
  })
})

describe('what Rose adds by itself', () => {
  beforeEach(async () => {
    await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
    await local.db
      .insert(transactions)
      .values([1, 2, 3].map((id) => recorded({ id, amount: id * 10, occurredAt: new Date(2026, 9 - id, 3) })))
  })

  it.each([
    ['goes to the home screen', goHome],
    ['shares another image', () => act(async () => shareImage('second'))],
  ])('is not added when the user %s, and nobody is told', async (_, go) => {
    const save = holdSaves()
    jest
      .mocked(readText)
      .mockResolvedValueOnce(SURE)
      .mockReturnValue(new Promise(() => {}))
    shareImage('first')
    await openSheet()
    await act(save.reached)
    await go()
    save.letGo()
    await settle()
    expect(await expenses()).toHaveLength(3)
    expect(copies().filter((file) => !file.endsWith('/second'))).toEqual([])
    expect(storage.contains(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS)).toBe(false)
  })
})

describe('what Rose adds by itself, once the window has closed', () => {
  it.each(CLOSED_NOT_UNMOUNTED)('is not added when %s before the sheet is unmounted', async (_, come) => {
    await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
    await local.db
      .insert(transactions)
      .values([1, 2, 3].map((id) => recorded({ id, amount: id * 10, occurredAt: new Date(2026, 9 - id, 3) })))
    const save = holdSaves()
    jest.mocked(readText).mockResolvedValue(SURE)
    shareImage('first')
    await openSheet()
    await act(save.reached)
    await act(async () => come())
    save.letGo()
    await settle()
    expect(await expenses()).toHaveLength(3)
  })
})

it('keeps no copy of an image when the user leaves without asking for anything', async () => {
  await shares('first', UNSURE, 'Check and add')
  await goHome()
  expect(phoneFiles()).toEqual([])
})
