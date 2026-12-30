import { categories, receipts, transactions, type NewTransaction } from '@/db/schema'
import { SAVE_WAITS_FOR } from '@/hooks/use-save-typed-expense'
import { useWaitingPhoto } from '@/hooks/use-add-receipts'
import { useExpenseReceipts, useAddingReceipts } from '@/hooks/use-expense-receipts'
import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { deleteTransaction } from '@/services/database/transactions-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { checkFile } from '@/services/receipts/check-file'
import { chooseFiles } from '@/services/receipts/choose-files'
import { ReceiptFileError } from '@/services/receipts/receipt-file-error'
import { keepCheckedFile } from '@/services/receipts/receipts'
import { hasCamera, takePhoto, takeWaitingPhoto } from '@/services/receipts/take-photo'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone } from '@/test-utils/phone-files'
import { chosenPdf, takenPhoto, workWithPapers } from '@/test-utils/receipt-papers'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReceiptFileErrorCode } from '@/types/receipt-file'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Text } from 'react-native'
import { ManualEntryScreen } from './manual-entry-screen'

// New expense with receipts, on a real database and with real files. Only the camera, the picker and what draws an image
// are stand-ins.
const mockRouter = { back: jest.fn(), dismissTo: jest.fn() }
let mockDb: LocalSqliteDb['db']
let mockIsOn = true

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
jest.mock('@/utils/receipt/receipts-on', () => ({
  get RECEIPTS_ON() {
    return mockIsOn
  },
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/rose-sealed-files')
jest.mock('@/services/receipts/check-file', () => ({ checkFile: jest.fn() }))
jest.mock('@/services/receipts/choose-files', () => ({ chooseFiles: jest.fn() }))
jest.mock('@/services/receipts/take-photo', () => ({
  hasCamera: jest.fn(),
  takePhoto: jest.fn(),
  takeWaitingPhoto: jest.fn(),
}))

let dbFile: string
let local: LocalSqliteDb
let client: QueryClient
let announce: jest.SpyInstance
/** The files that wait here instead of arriving at once, by their names. */
let held: Record<string, () => void>
let isHeld: (name: string) => boolean
let refusals: Record<string, ReceiptFileErrorCode>

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

beforeEach(async () => {
  jest.clearAllMocks()
  resetPhone()
  storage.clearAll()
  setEncryptionSecret(generateSecret())
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  mockIsOn = true
  held = {}
  isHeld = () => false
  refusals = {}
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
  jest.mocked(hasCamera).mockReturnValue(true)
  jest.mocked(takeWaitingPhoto).mockResolvedValue(null)
  jest.mocked(checkFile).mockImplementation(async ({ name = '' }) => {
    if (isHeld(name)) await new Promise<void>((resolve) => (held[name] = resolve))
    if (refusals[name]) throw new ReceiptFileError(refusals[name], 'no')
    return name.endsWith('.pdf') ? chosenPdf() : takenPhoto()
  })
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([
    { id: 1, name: 'Food' },
    { id: 2, name: 'Shopping' },
  ])
})

afterEach(async () => {
  // All forms have one queue: a file that is left waiting would hold up the next test.
  isHeld = () => false
  Object.values(held).forEach((letGo) => letGo())
  await wait(20)
  await act(() => hideToast())
  client.clear()
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

const app = (isOpen = true, other: React.ReactNode = null) => (
  <QueryClientProvider client={client}>
    {isOpen ? <ManualEntryScreen /> : null}
    {other}
    <ToastHost />
  </QueryClientProvider>
)

async function openForm() {
  await render(app())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Food' })).toBeTruthy())
}
/** The user leaves the form, or Android closes its window. */
const leave = async () => {
  await screen.rerender(app(false))
  await wait(50)
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const type = async (amount: string) => {
  for (const key of amount) await press(key)
}
const saveButton = () => screen.getByTestId('entry-save')
const save = () => fireEvent.press(saveButton())
const said = (message: string | RegExp) => waitFor(() => expect(screen.getByLabelText(message)).toBeTruthy())
const wentHome = () => waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/'))
const has = (count: number) =>
  waitFor(() => {
    expect(screen.queryByTestId('entry-receipts-adding')).toBeNull()
    expect(screen.getByRole('header', { name: `Receipts, ${count} of 5` })).toBeTruthy()
  })

/** Chooses files; each has its place, and is not stored yet. */
async function choose(names: string[], leftOut = 0) {
  const files = names.map((name) => ({ uri: `content://${name}`, name }))
  jest.mocked(chooseFiles).mockResolvedValueOnce({ files, leftOut })
  await wait(TAP_PAUSE)
  await fireEvent.press(screen.getByTestId('entry-receipts-add'))
  await fireEvent.press(screen.getByText('Choose files'))
}
async function add(...names: string[]) {
  await choose(names)
  await waitFor(() => expect(screen.queryByTestId('entry-receipts-adding')).toBeNull())
}

const expenses = () => local.db.select().from(transactions).orderBy(transactions.id)
const kept = async () =>
  (await local.db.select().from(receipts).orderBy(receipts.position)).map(({ transactionId, kind }) => [
    transactionId,
    kind,
  ])
const files = () => phoneFiles().filter((file) => file.startsWith('no_backup/receipts/')).length
/** Every file belongs to a row, and there is no plain copy. */
const nothingLeft = async (count: number) => {
  await waitFor(() => expect(phoneFiles()).toHaveLength(count * 2))
  expect(files()).toBe(count * 2)
}
const record = (row: Partial<NewTransaction> = {}) =>
  local.db.insert(transactions).values({
    id: 1,
    amount: 312,
    type: 'debit',
    source: 'sms',
    categoryId: 1,
    occurredAt: new Date(),
    ...row,
  })
const question = () => screen.queryByRole('header', { name: 'Already recorded?' })
const asks = async () => {
  await waitFor(() => expect(question()).toBeTruthy())
  await wait(TAP_PAUSE)
}

describe('a build where receipts are off', () => {
  it('has no place for one, saves as before, and asks nothing', async () => {
    mockIsOn = false
    await record()
    await openForm()
    expect(screen.queryByTestId(/^entry-receipts/)).toBeNull()
    await type('312')
    await save()
    await said('Expense saved')
    expect(await expenses()).toHaveLength(2)
  })
})

it('saves an expense without a receipt as before, also one that Rose may have', async () => {
  await record()
  await openForm()
  await type('312')
  await save()
  await wentHome()
  await said('Expense saved')
  expect(question()).toBeNull()
  expect(await expenses()).toHaveLength(2)
})

it('stores each file encrypted at once, and Save gives them to the expense in their order', async () => {
  await openForm()
  await type('5539')
  await add('front.jpg')
  // Stored before Save, with no plain copy and no row.
  await nothingLeft(1)
  expect(await kept()).toEqual([])
  await add('warranty.pdf')
  await has(2)
  expect(screen.getByLabelText('Receipt 2 of 2, PDF')).toBeTruthy()
  expect(announce).toHaveBeenLastCalledWith('1 receipt added. 2 of 5.')

  await press('Shopping')
  await save()
  await wentHome()
  await said('Expense saved')
  expect(await expenses()).toMatchObject([{ id: 1, amount: 5539, categoryId: 2 }])
  expect(await kept()).toEqual([
    [1, 'photo'],
    [1, 'pdf'],
  ])
  await leave()
  await nothingLeft(2)
})

it('takes a photo, which has no expense to wait for after a restart', async () => {
  storage.set(MMKV_KEYS.RECEIPTS.PHOTO_FOR, 7)
  let noted: number | undefined = 7
  jest.mocked(takePhoto).mockImplementation(async () => {
    noted = storage.getNumber(MMKV_KEYS.RECEIPTS.PHOTO_FOR)
    return { uri: takenPhoto().uri }
  })
  await openForm()
  await press('Add a receipt, optional')
  await fireEvent.press(screen.getByText('Take a photo'))
  await has(1)
  // An earlier photo was for expense 7. This one must not go there.
  expect(noted).toBeUndefined()
})

it('deletes a photo that waited after Android had ended Rose behind the camera', async () => {
  await record()
  await openForm()
  jest.mocked(takePhoto).mockReturnValue(new Promise(() => {}))
  await press('Add a receipt, optional')
  await fireEvent.press(screen.getByText('Take a photo'))

  // The next start.
  const { uri } = takenPhoto()
  jest.mocked(takeWaitingPhoto).mockResolvedValue({ uri })
  function Start() {
    useWaitingPhoto()
    return null
  }
  await screen.rerender(app(false, <Start />))
  await waitFor(() => expect(phoneFiles()).toEqual([]))
  expect(await kept()).toEqual([])
  expect(screen.queryByTestId('toast')).toBeNull()
})

it('deletes a photo that comes back to a form that is gone', async () => {
  let taken = (_: { uri: string }) => {}
  jest.mocked(takePhoto).mockReturnValue(new Promise((resolve) => (taken = resolve)))
  await openForm()
  await add('a.jpg')
  await fireEvent.press(screen.getByTestId('entry-receipts-add'))
  await wait(TAP_PAUSE)
  await fireEvent.press(screen.getByTestId('entry-receipts-add'))
  await fireEvent.press(screen.getByText('Take a photo'))
  await leave()
  const { uri } = takenPhoto()
  await act(async () => taken({ uri }))
  await waitFor(() => expect(phoneFiles()).toEqual([]))
})

describe('leaving without saving', () => {
  it('deletes what was added, and what was taken off', async () => {
    await openForm()
    await add('a.jpg', 'b.jpg')
    await wait(TAP_PAUSE)
    await press('Take off receipt 1')
    await said(/^Receipt taken off/)
    expect(files()).toBe(4)
    await leave()
    expect(phoneFiles()).toEqual([])
    expect(screen.queryByTestId('toast')).toBeNull()
  })

  it('deletes a file that arrives after that, and takes in none that still waits', async () => {
    isHeld = (name) => name === 'slow.jpg'
    await openForm()
    await choose(['slow.jpg', 'next.jpg'])
    await waitFor(() => expect(held['slow.jpg']).toBeDefined())
    await leave()
    held['slow.jpg']()
    await wait(100)
    expect(phoneFiles()).toEqual([])
    expect(jest.mocked(checkFile).mock.calls.map(([{ name }]) => name)).toEqual(['slow.jpg'])
    expect(screen.queryByTestId('toast')).toBeNull()
  })
})

describe('the cross', () => {
  it('takes one off, Undo puts it back in its place, and its files go with the toast', async () => {
    await openForm()
    await add('a.pdf', 'b.jpg', 'c.pdf')
    await has(3)
    await wait(TAP_PAUSE)
    await press('Take off receipt 2')
    await has(2)
    await press('Undo')
    await has(3)
    expect(screen.getByLabelText('Receipt 2 of 3, photo')).toBeTruthy()

    await wait(TAP_PAUSE)
    await press('Take off receipt 2')
    expect(files()).toBe(6)
    await act(() => hideToast())
    expect(files()).toBe(4)
    expect(screen.getByLabelText('Receipt 2 of 2, PDF')).toBeTruthy()
  })

  it('does not take the next one off with the second tap of a double tap', async () => {
    await openForm()
    await add('a.jpg', 'b.jpg')
    await wait(TAP_PAUSE)
    await press('Take off receipt 1')
    await press('Take off receipt 1')
    await has(1)
  })

  it('is final once another file takes the last place', async () => {
    await openForm()
    await add('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg')
    await has(5)
    expect(screen.queryByTestId('entry-receipts-add')).toBeNull()
    await wait(TAP_PAUSE)
    await press('Take off receipt 5')
    await said(/^Receipt taken off/)
    await add('f.jpg')
    await has(5)
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(files()).toBe(10)
  })

  it('is final once the sheet opens for the last place: Undo over it would make six', async () => {
    // checkFile() stands in for the camera's file too.
    jest.mocked(takePhoto).mockResolvedValue({ uri: 'file:///photo' })
    await openForm()
    await type('90')
    await add('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg')
    await wait(TAP_PAUSE)
    await press('Take off receipt 5')
    await said(/^Receipt taken off/)
    await wait(TAP_PAUSE)
    await fireEvent.press(screen.getByTestId('entry-receipts-add'))
    expect(screen.queryByText('Undo', { includeHiddenElements: true })).toBeNull()

    await fireEvent.press(screen.getByText('Take a photo'))
    await has(5)
    await save()
    await wentHome()
    expect(await kept()).toHaveLength(5)
    await leave()
    await nothingLeft(5)
  })

  it('can be undone over the sheet while there is room for both', async () => {
    await openForm()
    await add('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')
    await wait(TAP_PAUSE)
    await press('Take off receipt 1')
    await said(/^Receipt taken off/)
    await wait(TAP_PAUSE)
    await fireEvent.press(screen.getByTestId('entry-receipts-add'))
    // Two were chosen for two places, and Undo took one of them meanwhile.
    let chosen = (_: Awaited<ReturnType<typeof chooseFiles>>) => {}
    jest.mocked(chooseFiles).mockReturnValueOnce(new Promise((resolve) => (chosen = resolve)))
    await fireEvent.press(screen.getByText('Choose files'))
    await fireEvent.press(screen.getByText('Undo', { includeHiddenElements: true }))
    await act(async () =>
      chosen({ files: ['e.jpg', 'f.jpg'].map((name) => ({ uri: `content://${name}`, name })), leftOut: 0 })
    )
    await has(5)
    await said('Five receipts is the most, so Rose couldn’t keep that one.')
    await nothingLeft(5)
  })

  it('is final once Save is tapped: there is no Undo any more', async () => {
    isHeld = (name) => name === 'slow.jpg'
    await openForm()
    await type('90')
    await add('a.jpg', 'b.jpg')
    await choose(['slow.jpg'])
    await waitFor(() => expect(held['slow.jpg']).toBeDefined())
    await wait(TAP_PAUSE)
    await press('Take off receipt 1')
    await said(/^Receipt taken off/)
    await save()
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    held['slow.jpg']()
    await wentHome()
    expect(await kept()).toHaveLength(2)
    await leave()
    await nothingLeft(2)
  })
})

it('saves with five', async () => {
  await openForm()
  await type('90')
  await add('a.jpg', 'b.jpg', 'c.jpg', 'd.jpg')
  await add('e.jpg')
  await save()
  await wentHome()
  expect(await kept()).toHaveLength(5)
})

it('says why a file is refused, and saves with the others', async () => {
  refusals = { 'big.pdf': 'TOO_LARGE' }
  await openForm()
  await type('90')
  await add('big.pdf', 'a.jpg')
  await said('That file is larger than 50 MB. Try a smaller file.')
  expect(announce).toHaveBeenLastCalledWith(
    '1 receipt added. 1 of 5. That file is larger than 50 MB. Try a smaller file.'
  )
  await save()
  await wentHome()
  expect(await kept()).toHaveLength(1)
  await nothingLeft(1)
})

it('says that more were chosen than fit', async () => {
  await openForm()
  await choose(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'], 2)
  await said('Only 5 more fit, so Rose kept the first 5.')
})

describe('Save while a file is still being stored', () => {
  beforeEach(() => (isHeld = (name) => name === 'slow.jpg'))

  async function saveWithSlowOne() {
    await openForm()
    await type('90')
    await add('a.jpg')
    await choose(['slow.jpg'])
    await waitFor(() => expect(held['slow.jpg']).toBeDefined())
    await save()
  }

  it('waits for it, is off, and saves once', async () => {
    await saveWithSlowOne()
    await waitFor(() => expect(screen.getByText('Saving…')).toBeTruthy())
    expect(saveButton()).toBeDisabled()
    expect(announce).toHaveBeenLastCalledWith('Saving. Keeping 1 receipt.')
    await save()
    // What is saved is what was there at the tap.
    await type('5')
    await press('Shopping')
    await wait(TAP_PAUSE)
    await press('Take off receipt 1')
    expect(await expenses()).toEqual([])

    held['slow.jpg']()
    await wentHome()
    expect(await expenses()).toMatchObject([{ amount: 90, categoryId: 1 }])
    expect(await kept()).toHaveLength(2)
    await leave()
    await nothingLeft(2)
  })

  it('says afterwards why that one was refused', async () => {
    refusals = { 'slow.jpg': 'NOT_IMAGE_OR_PDF' }
    await saveWithSlowOne()
    held['slow.jpg']()
    await said('Expense saved')
    expect(await kept()).toHaveLength(1)
    await act(() => hideToast())
    await said('Rose keeps images and PDFs. That file is neither.')
  })

  it('goes on when the user leaves meanwhile', async () => {
    await saveWithSlowOne()
    await leave()
    held['slow.jpg']()
    await said('Expense saved')
    expect(await kept()).toHaveLength(2)
    expect(mockRouter.dismissTo).not.toHaveBeenCalled()
    await nothingLeft(2)
  })

  it('adds it as new when the user has left and it may be recorded: nobody can answer', async () => {
    await record({ amount: 90 })
    await saveWithSlowOne()
    await leave()
    held['slow.jpg']()
    await said('Expense saved')
    expect(await expenses()).toHaveLength(2)
    expect((await kept()).map(([owner]) => owner)).toEqual([2, 2])
  })

  describe('and it does not come in time', () => {
    const realSetTimeout = global.setTimeout
    // Not with jest.spyOn: Testing Library takes a mocked setTimeout for Jest's fake timers.
    beforeEach(() => {
      global.setTimeout = ((run: () => void, ms?: number) =>
        realSetTimeout(run, ms === SAVE_WAITS_FOR ? 150 : ms)) as typeof setTimeout
    })
    afterEach(() => void (global.setTimeout = realSetTimeout))

    function Page() {
      const { data } = useExpenseReceipts(1)
      const adding = useAddingReceipts(1)
      return <Text>{`${data?.length} kept, ${adding} coming`}</Text>
    }

    it('saves without it, and the expense gets it when it comes', async () => {
      await saveWithSlowOne()
      await wentHome()
      expect(await kept()).toHaveLength(1)
      await screen.rerender(app(false, <Page />))
      await waitFor(() => expect(screen.getByText('1 kept, 1 coming')).toBeTruthy())

      held['slow.jpg']()
      await waitFor(() => expect(screen.getByText('2 kept, 0 coming')).toBeTruthy())
      expect(await kept()).toHaveLength(2)
      await nothingLeft(2)
    })

    it('says so when that one is refused in the end', async () => {
      refusals = { 'slow.jpg': 'UNREADABLE' }
      await saveWithSlowOne()
      await said('Expense saved')
      await leave()
      await act(() => hideToast())
      held['slow.jpg']()
      await said('Rose couldn’t read that file. Try another copy of it.')
      expect(await kept()).toHaveLength(1)
      await nothingLeft(1)
    })

    it('says why another one was refused right before it gave up waiting', async () => {
      isHeld = (name) => name !== 'a.jpg'
      refusals = { 'bad.jpg': 'TOO_LARGE' }
      await openForm()
      await type('90')
      await choose(['slow.jpg', 'bad.jpg'])
      // The next file starts while the slow one is waited for.
      await waitFor(() => expect(held['bad.jpg']).toBeDefined())
      await save()
      held['bad.jpg']()
      await said('Expense saved')
      await leave()
      await act(() => hideToast())
      await waitFor(() => expect(screen.getByLabelText(/^That file is larger than 50 MB/)).toBeTruthy(), {
        timeout: 5000,
      })
    })

    describe('and is refused while the question is open, so that no receipt is left', () => {
      async function askThenRefuse() {
        refusals = { 'slow.jpg': 'TOO_LARGE' }
        await openForm()
        await type('90')
        await choose(['slow.jpg'])
        await waitFor(() => expect(held['slow.jpg']).toBeDefined())
        await save()
        await asks()
        held['slow.jpg']()
        await said(/^That file is larger than 50 MB/)
        expect(screen.queryByTestId('entry-receipts')).toBeNull()
        expect(screen.queryByTestId('same-expense-note')).toBeNull()
      }

      it('Same expense adds no second one', async () => {
        await record({ amount: 90 })
        await askThenRefuse()
        await press('Same expense')
        await wentHome()
        await said('Already recorded')
        expect(await expenses()).toHaveLength(1)
        await nothingLeft(0)
      })

      it('Leave it deleted adds nothing', async () => {
        await record({ amount: 90 })
        await deleteTransaction(local.db, 1)
        await askThenRefuse()
        await press('Leave it deleted')
        await wentHome()
        await said('It stays deleted')
        expect(await expenses()).toMatchObject([{ id: 1, deletedAt: expect.any(Date) }])
        await nothingLeft(0)
      })

      it('Add as new adds it', async () => {
        await record({ amount: 90 })
        await askThenRefuse()
        await press('Add as new')
        await wentHome()
        await said('Expense saved')
        expect(await expenses()).toHaveLength(2)
        await nothingLeft(0)
      })
    })

    it('saves an expense whose only file never came, and asks first, as with one that did', async () => {
      await record({ amount: 90 })
      await openForm()
      await type('90')
      await choose(['slow.jpg'])
      await waitFor(() => expect(held['slow.jpg']).toBeDefined())
      await save()
      await asks()
      await press('Same expense')
      await wentHome()
      held['slow.jpg']()
      await waitFor(async () => expect(await kept()).toEqual([[1, 'photo']]))
      expect(await expenses()).toHaveLength(1)
    })
  })
})

it('saves once with two taps on Save', async () => {
  await openForm()
  await type('90')
  await add('a.jpg')
  // Both before the button is drawn again, as with a fast double tap.
  const { onClick } = saveButton().props as { onClick: (event: object) => void }
  await act(async () => {
    onClick({ stopPropagation: () => {} })
    onClick({ stopPropagation: () => {} })
  })
  await wentHome()
  await wait(100)
  expect(await expenses()).toHaveLength(1)
  expect(await kept()).toHaveLength(1)
})

it('keeps the form with its receipts when the save fails, and saves the next time', async () => {
  await openForm()
  await type('90')
  await add('a.jpg')
  const fail = jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk full'))
  await save()
  await said('Couldn’t save the expense')
  await has(1)
  expect(await expenses()).toEqual([])
  expect(files()).toBe(2)
  fail.mockRestore()
  await save()
  await wentHome()
  expect(await kept()).toEqual([[1, 'photo']])
})

describe('Already recorded?', () => {
  it('shows both, and is closed: the form is as it was', async () => {
    await record()
    await openForm()
    await type('312')
    await press('Shopping')
    await add('a.jpg')
    await save()
    await asks()
    expect(screen.getByLabelText(/^You typed: No merchant, ₹312, /)).toBeTruthy()
    expect(screen.getByLabelText(/^In Rose: No merchant, ₹312, .*Read from SMS$/)).toBeTruthy()
    expect(screen.getByText('Same expense files it under Shopping.')).toBeTruthy()
    expect(screen.queryByTestId('same-expense-note')).toBeNull()

    await fireEvent.press(screen.getByTestId('same-expense-sheet-scrim', { includeHiddenElements: true }))
    await waitFor(() => expect(question()).toBeNull())
    await has(1)
    expect(screen.getByLabelText('Amount, ₹312')).toBeTruthy()
    expect(saveButton()).toBeEnabled()
    expect(mockRouter.dismissTo).not.toHaveBeenCalled()
    // It asks again.
    await save()
    await asks()
    await leave()
    expect(phoneFiles()).toEqual([])
    expect(await expenses()).toHaveLength(1)
  })

  it('Same expense gives it the receipts, and says where they are', async () => {
    await record()
    await openForm()
    await type('312')
    await add('a.jpg', 'b.pdf')
    await save()
    await asks()
    await press('Same expense')
    await wentHome()
    await said('Your 2 receipts are with Food · ₹312')
    expect(await expenses()).toHaveLength(1)
    expect(await kept()).toEqual([
      [1, 'photo'],
      [1, 'pdf'],
    ])
    await leave()
    await nothingLeft(2)
  })

  it('says before the answer when only the first one fits', async () => {
    await record()
    for (let count = 0; count < 4; count++) await keepCheckedFile(local.db, 1, takenPhoto())
    await openForm()
    await type('312')
    await add('a.pdf', 'b.jpg')
    await save()
    await asks()
    expect(screen.getByTestId('same-expense-note')).toHaveTextContent(
      'It has 4 receipts already, so only the first of your 2 will be kept.'
    )
    await press('Same expense')
    await said('Your receipt is with Food · ₹312')
    expect((await kept()).at(-1)).toEqual([1, 'pdf'])
    await leave()
    await nothingLeft(5)
  })

  it('Same expense with one that has five adds nothing', async () => {
    await record()
    for (let count = 0; count < 5; count++) await keepCheckedFile(local.db, 1, takenPhoto())
    await openForm()
    await type('312')
    await add('a.jpg')
    await save()
    await asks()
    expect(screen.getByText('It has 5 receipts already, so yours won’t be kept.')).toBeTruthy()
    await press('Same expense')
    await said('Already recorded')
    await leave()
    await nothingLeft(5)
  })

  it('Add as new saves it with them', async () => {
    await record()
    await openForm()
    await type('312')
    await add('a.jpg')
    await save()
    await asks()
    await press('Add as new')
    await wentHome()
    await said('Expense saved')
    expect(await kept()).toEqual([[2, 'photo']])
  })

  it('Leave it deleted saves nothing, and the receipts go', async () => {
    await record()
    await deleteTransaction(local.db, 1)
    await openForm()
    await type('312')
    await add('a.jpg')
    await save()
    await asks()
    expect(screen.getByText('If you leave it deleted, your receipt isn’t kept.')).toBeTruthy()
    await press('Leave it deleted')
    await wentHome()
    await said('It stays deleted')
    await leave()
    expect(phoneFiles()).toEqual([])
    expect(await expenses()).toHaveLength(1)
  })

  it('stays when the answer can’t be saved, and can be answered again', async () => {
    await record()
    await openForm()
    await type('312')
    await add('a.jpg')
    await save()
    await asks()
    jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk full'))
    await press('Add as new')
    await said('Couldn’t save the expense')
    expect(question()).toBeTruthy()
    await press('Add as new')
    await wentHome()
    expect(await kept()).toEqual([[2, 'photo']])
  })
})
