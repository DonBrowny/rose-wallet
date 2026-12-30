import { EXPENSE_RECEIPTS_QUERY_KEY } from '@/hooks/use-expense-receipts'
import { TOLD_WITHIN } from '@/hooks/tell-receipts'
import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { ExpenseDetailScreen } from '@/screens/expense-detail-screen/expense-detail-screen'
import { deleteTransaction, fetchExpenseDetail } from '@/services/database/transactions-repository'
import { removeFilesOfDeleted } from '@/services/kept-files/kept-files'
import { closePdf, drawPage } from '@/services/pdf/pdf-pages'
import { NEXT_FILE_AFTER } from '@/services/receipts/add-receipts'
import { chooseFiles } from '@/services/receipts/choose-files'
import { ReceiptFileError } from '@/services/receipts/receipt-file-error'
import {
  fetchReceiptPhoto,
  fetchReceipts,
  keepReceipts,
  openReceiptPdf,
  removeReceipt,
} from '@/services/receipts/receipts'
import { makeShareCopy } from '@/services/receipts/share-copy'
import { hasCamera, takePhoto } from '@/services/receipts/take-photo'
import type { ExpenseDetail } from '@/types/expense'
import type { KeptReceipt } from '@/types/receipt'
import type { ReceiptRefusal } from '@/types/receipt-store'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { hideToast, showToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, Stack } from 'expo-router'
import { renderRouter, testRouter } from 'expo-router/testing-library'
import * as Sharing from 'expo-sharing'
import { AccessibilityInfo, AppState, BackHandler, Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { ReceiptScreen } from './receipt-screen'

// Expense detail and the opened receipt together, under their real paths. What is kept is a list here: that it is kept
// encrypted, and that a PDF has a plain copy, is for receipts.spec.ts.
let mockIsOn = true
jest.mock('@/utils/receipt/receipts-on', () => ({
  get RECEIPTS_ON() {
    return mockIsOn
  },
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/receipts-repository')
jest.mock('@/services/database/categories-repository', () => ({ getAllCategories: async () => [] }))
jest.mock('@/services/screenshots/screenshots', () => ({ fetchScreenshot: async () => null }))
jest.mock('@/services/kept-files/kept-files', () => ({ removeFilesOfDeleted: jest.fn() }))
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/receipts', () => ({
  fetchReceipts: jest.fn(),
  fetchReceiptPhoto: jest.fn(),
  keepReceipts: jest.fn(),
  openReceiptPdf: jest.fn(),
  removeReceipt: jest.fn(),
}))
jest.mock('@/services/receipts/share-copy', () => ({ makeShareCopy: jest.fn() }))
jest.mock('@/services/receipts/take-photo', () => ({
  hasCamera: jest.fn(),
  takePhoto: jest.fn(),
  takeWaitingPhoto: jest.fn(),
}))
jest.mock('@/services/receipts/choose-files', () => ({ chooseFiles: jest.fn() }))
jest.mock('@/services/receipts/receipt-copies', () => ({ deletePlainCopy: jest.fn() }))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }))

const EXPENSE = {
  id: 5,
  amount: 5539,
  merchantName: 'Kaveri Electronics',
  categoryName: 'Shopping',
  occurredAt: new Date(2026, 11, 12, 16, 5),
  source: 'manual',
  monthTotal: 9000,
} as ExpenseDetail

const receipt = (id: number, kind: KeptReceipt['kind'] = 'photo'): KeptReceipt => ({
  id,
  kind,
  image: { uri: `data:small-${id}`, width: 600, height: 800 },
  addedAt: new Date(2026, 11, 12, 19, 5),
})

let kept: KeptReceipt[]
/** What each file ends as, by its name. Kept, when it is not here. */
let refusals: Record<string, ReceiptRefusal>
/** The files that wait here instead of being stored at once, by their names. */
let held: Record<string, () => void>
let isHeld: (name: string) => boolean
let queryClient: QueryClient
let announce: jest.SpyInstance
let isScreenReaderOn: boolean

type BackListener = Parameters<typeof BackHandler.addEventListener>[1]
let backListeners: BackListener[]

/** Android asks the newest listener first, until one says that it has done something. */
const pressAndroidBack = () =>
  act(() => {
    const event = { type: 'hardwareBackPress', timeStamp: Date.now() }
    backListeners.toReversed().some((listener) => listener(event as never))
  })

/** renderRouter has Jest's own timers, on which TanStack Query tells of what has changed. */
async function settle(ms = 20) {
  for (let turn = 0; turn < 4; turn++) await act(() => jest.advanceTimersByTimeAsync(ms / 4))
}

async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}

beforeEach(() => {
  mockIsOn = true
  backListeners = []
  isScreenReaderOn = false
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) } as never
  })
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockImplementation(async () => isScreenReaderOn)
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
  AppState.currentState = 'active'

  kept = []
  refusals = {}
  held = {}
  isHeld = () => false
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(deleteTransaction).mockResolvedValue()
  jest.mocked(removeFilesOfDeleted).mockResolvedValue()
  jest.mocked(fetchReceipts).mockImplementation(async () => [...kept])
  jest.mocked(fetchReceiptPhoto).mockImplementation(async (_, id) => ({ uri: `data:${id}`, width: 1200, height: 1600 }))
  jest.mocked(removeReceipt).mockImplementation(async (_, id) => {
    kept = kept.filter((one) => one.id !== id)
  })
  jest.mocked(keepReceipts).mockImplementation(async (_db, _id, [{ name = '' }]) => {
    if (isHeld(name)) await new Promise<void>((resolve) => (held[name] = resolve))
    if (refusals[name]) return [{ status: 'refused', reason: refusals[name] }]
    const added = receipt(Math.max(0, ...kept.map(({ id }) => id)) + 1, name.endsWith('.pdf') ? 'pdf' : 'photo')
    kept = [...kept, added]
    return [{ status: 'kept', receipt: added }]
  })
  jest.mocked(hasCamera).mockReturnValue(true)
  jest.mocked(takePhoto).mockResolvedValue({ uri: 'file:///photo', name: 'taken' })
  jest.mocked(makeShareCopy).mockResolvedValue({
    uri: 'file:///cache/shared-receipts/1/Receipt.jpg',
    name: 'Receipt.jpg',
    mimeType: 'image/jpeg',
  })
  jest.mocked(Sharing.shareAsync).mockResolvedValue()
  jest.mocked(openReceiptPdf).mockResolvedValue({
    id: 'pdf-1',
    pages: Array.from({ length: 6 }, () => ({ width: 595, height: 842 })),
  })
  jest.mocked(drawPage).mockImplementation(async (_, page, width) => ({
    width,
    height: width,
    jpeg: new Uint8Array([page]),
  }))
  jest.mocked(closePdf).mockResolvedValue()
  queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } })
})

afterEach(async () => {
  await act(() => hideToast())
  queryClient.clear()
  jest.clearAllMocks()
})

function choose(names: string[], leftOut = 0) {
  jest
    .mocked(chooseFiles)
    .mockResolvedValueOnce({ files: names.map((name) => ({ uri: `content://${name}`, name })), leftOut })
}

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

/** The screens under their real paths, with Home under them, as in src/app. */
async function open(path: string) {
  const app = await renderRouter(
    {
      _layout: { default: App, unstable_settings: { anchor: 'index' } },
      index: () => <Text>Home</Text>,
      '(shared)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(shared)/settings/index': () => <Text>Settings</Text>,
      '(shared)/expense/[id]/index': ExpenseDetailScreen,
      '(shared)/expense/[id]/receipt/[receiptId]': ReceiptScreen,
    },
    { initialUrl: path }
  )
  await settle()
  return app
}

async function openExpense() {
  const app = await open('/')
  await testRouter.push('/expense/5')
  // As long as nobody could have meant the place to add.
  await settle(TAP_PAUSE + 100)
  return app
}

async function openReceipt(name: string | RegExp) {
  const app = await openExpense()
  await press(name)
  return app
}

async function addFiles(names: string[], leftOut = 0) {
  choose(names, leftOut)
  await press(/^Add a receipt/)
  await press('Choose files')
  await settle()
}

const previews = () => screen.queryAllByRole('button', { name: /^Receipt/ }).map((one) => one.props.accessibilityLabel)
/** Jest measures nothing: the table lies out when it is told its size. */
async function layOut() {
  await fireEvent(screen.getByTestId('receipt'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 480 } },
  })
  await settle()
}
async function shownPaper() {
  await layOut()
  return screen.getByTestId('receipt-page-1-image').props.source.uri
}

describe('adding on Expense detail', () => {
  it('starts with the place for the first one, and opens the sheet', async () => {
    await openExpense()
    await press('Add a receipt')

    expect(screen.getByText('Up to 50 MB each')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeOnTheScreen()
  })

  it('leaves the photo out on a phone with no camera app', async () => {
    jest.mocked(hasCamera).mockReturnValue(false)
    await openExpense()
    await press('Add a receipt')

    expect(screen.queryByRole('button', { name: 'Take a photo' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Choose files' })).toBeOnTheScreen()
  })

  it('keeps a photo, which has its place at once and its picture when it is stored', async () => {
    isHeld = () => true
    await openExpense()
    await press('Add a receipt')
    await press('Take a photo')

    // Noted before the camera opens: Android can end Rose behind it.
    expect(storage.getNumber(MMKV_KEYS.RECEIPTS.PHOTO_FOR)).toBe(5)
    expect(screen.queryByText('Up to 50 MB each')).toBeNull()
    expect(screen.getByLabelText('Keeping 1 receipt')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Receipts, 0 of 5' })).toBeOnTheScreen()

    held.taken()
    await settle()
    expect(previews()).toEqual(['Receipt, photo'])
    expect(screen.queryByLabelText(/^Keeping/)).toBeNull()
    expect(announce).toHaveBeenLastCalledWith('1 receipt added. 1 of 5.')
    // The small pictures of the others are not decrypted again for it.
    expect(fetchReceipts).toHaveBeenCalledTimes(1)
  })

  it('does nothing when the user comes back without a photo, or without a file', async () => {
    jest.mocked(takePhoto).mockResolvedValue(null)
    await openExpense()
    await press('Add a receipt')
    await press('Take a photo')
    await addFiles([])

    expect(keepReceipts).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Add a receipt' })).toBeOnTheScreen()
    expect(screen.queryByTestId('toast')).toBeNull()
  })

  it('says so when no camera app answers', async () => {
    jest.mocked(takePhoto).mockRejectedValue(new ReceiptFileError('NO_CAMERA_APP', 'none'))
    await openExpense()
    await press('Add a receipt')
    await press('Take a photo')

    expect(screen.getByLabelText('No camera app answered. Choose files instead.')).toBeOnTheScreen()
  })

  it('says so when the picker gives a file that is gone', async () => {
    jest.mocked(chooseFiles).mockRejectedValueOnce(new ReceiptFileError('UNREADABLE', 'gone'))
    await openExpense()
    await press('Add a receipt')
    await press('Choose files')

    expect(screen.getByLabelText('Rose couldn’t read that file. Try another copy of it.')).toBeOnTheScreen()
  })

  it('keeps several, each with its place at once, and asks for no more than fit', async () => {
    isHeld = () => true
    kept = [receipt(1)]
    await openExpense()
    await addFiles(['a.jpg', 'b.pdf'])
    expect(chooseFiles).toHaveBeenCalledWith(4)
    expect(screen.getByLabelText('Keeping 2 receipts')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Add a receipt. 2 more fit.' })).toBeOnTheScreen()

    held['a.jpg']()
    await settle()
    expect(previews()).toEqual(['Receipt 1 of 2, photo', 'Receipt 2 of 2, photo'])
    expect(screen.getByLabelText('Keeping 1 receipt')).toBeOnTheScreen()
    expect(announce).not.toHaveBeenCalled()

    held['b.pdf']()
    await settle()
    expect(previews()).toHaveLength(3)
    // One announcement for all that was chosen.
    expect(announce.mock.calls).toEqual([['2 receipts added. 3 of 5.']])
  })

  it('has no place to add once there are five', async () => {
    kept = [1, 2, 3].map((id) => receipt(id))
    await openExpense()
    await addFiles(['a.jpg', 'b.jpg'], 1)

    expect(previews()).toHaveLength(5)
    expect(screen.queryByRole('button', { name: /^Add a receipt/ })).toBeNull()
    expect(screen.getByLabelText('Only 2 more fit, so Rose kept the first 2.')).toBeOnTheScreen()
  })

  it('keeps the good ones, and says why of the others, one reason after the other', async () => {
    refusals = { 'large.pdf': 'too-large', 'larger.pdf': 'too-large', 'locked.pdf': 'locked' }
    await openExpense()
    await addFiles(['large.pdf', 'a.jpg', 'locked.pdf', 'larger.pdf'])

    expect(previews()).toEqual(['Receipt, photo'])
    expect(screen.queryByLabelText(/^Keeping/)).toBeNull()
    const [large, locked] = [
      '2 files are larger than 50 MB. Try smaller files.',
      'That PDF needs a password, so Rose can’t keep it.',
    ]
    expect(screen.getByLabelText(large)).toBeOnTheScreen()
    // In one announcement, or TalkBack would break off the first of two.
    expect(announce.mock.calls).toEqual([[`1 receipt added. 1 of 5. ${large}`]])
    expect(screen.getByTestId('toast-host').props.accessibilityLiveRegion).toBe('none')

    await settle(4100)
    expect(screen.getByLabelText(locked)).toBeOnTheScreen()
    expect(screen.getByTestId('toast-host').props.accessibilityLiveRegion).toBe('polite')
  })

  it('goes back to the dashed row when nothing could be kept', async () => {
    refusals = { 'a.jpg': 'phone-full' }
    await openExpense()
    await addFiles(['a.jpg'])

    expect(screen.getByRole('button', { name: 'Add a receipt' })).toBeOnTheScreen()
    expect(screen.getByLabelText(/^This phone is short of space/)).toBeOnTheScreen()
    // The toast is what TalkBack hears.
    expect(announce).not.toHaveBeenCalled()
  })

  it('goes on when the user leaves, and shows what is kept when the expense is opened again', async () => {
    isHeld = () => true
    const app = await openExpense()
    await addFiles(['a.jpg', 'b.jpg'])
    await act(() => router.back())
    expect(app.getPathname()).toBe('/')
    held['a.jpg']()
    await settle()

    await testRouter.push('/expense/5')
    await settle()
    expect(previews()).toEqual(['Receipt, photo'])
    expect(screen.getByLabelText('Keeping 1 receipt')).toBeOnTheScreen()
    held['b.jpg']()
    await settle()
    expect(previews()).toHaveLength(2)
    // Said to whoever stayed, and the user did not.
    expect(announce).not.toHaveBeenCalled()
  })

  it('never says less than there are when the receipts are read while one is added', async () => {
    await openExpense()
    // This read started before the file was stored, and ends after it.
    let endRead = () => {}
    jest.mocked(fetchReceipts).mockImplementationOnce(() => new Promise((resolve) => (endRead = () => resolve([]))))
    void queryClient.invalidateQueries({ queryKey: [EXPENSE_RECEIPTS_QUERY_KEY] })
    await addFiles(['a.jpg'])
    endRead()
    await settle()

    expect(previews()).toEqual(['Receipt, photo'])
  })

  it('shows a receipt that is stored while the expense is read for the first time', async () => {
    isHeld = () => true
    await openExpense()
    await addFiles(['a.jpg'])
    await act(() => router.back())
    await settle()
    // This read finds the rows before the file is stored, and is busy with the small pictures after it.
    let endRead = () => {}
    jest.mocked(fetchReceipts).mockImplementationOnce(() => new Promise((resolve) => (endRead = () => resolve([]))))
    await testRouter.push('/expense/5')
    await settle()
    held['a.jpg']()
    await settle()
    endRead()
    await settle()

    expect(previews()).toEqual(['Receipt, photo'])
    expect(screen.queryByLabelText(/^Keeping/)).toBeNull()
  })

  it('says why a file is refused without waiting for a slow one that was chosen with it', async () => {
    isHeld = (name) => name === 'cloud.jpg'
    refusals = { 'locked.pdf': 'locked', 'locked-too.pdf': 'locked' }
    await openExpense()
    await addFiles(['cloud.jpg', 'a.jpg', 'locked.pdf', 'locked-too.pdf'])
    // The next file starts once the slow one has held them up long enough.
    await settle(NEXT_FILE_AFTER)
    expect(announce).not.toHaveBeenCalled()
    await settle(TOLD_WITHIN)

    // What is known together is told together.
    const refused = '2 PDFs need a password, so Rose can’t keep them.'
    expect(announce.mock.calls).toEqual([[`1 receipt added. 1 of 5. ${refused}`]])
    expect(screen.getByLabelText(refused)).toBeOnTheScreen()
    expect(screen.getByLabelText('Keeping 1 receipt')).toBeOnTheScreen()

    await settle(4100)
    held['cloud.jpg']()
    await settle()
    expect(announce).toHaveBeenLastCalledWith('1 receipt added. 2 of 5.')
    // And nothing of it twice.
    expect(screen.queryByTestId('toast')).toBeNull()
  })

  it('says that more were chosen than fit, once, also while a slow file is waited for', async () => {
    isHeld = () => true
    kept = [1, 2, 3].map((id) => receipt(id))
    await openExpense()
    await addFiles(['cloud.jpg', 'a.jpg'], 1)
    await settle(TOLD_WITHIN)
    // None was refused, and none is kept yet.
    expect(screen.getByLabelText('Only 2 more fit, so Rose took the first 2.')).toBeOnTheScreen()

    await settle(NEXT_FILE_AFTER)
    held['a.jpg']()
    held['cloud.jpg']()
    await settle()
    expect(previews()).toHaveLength(5)
    expect(screen.queryByTestId('toast')).toBeNull()
  })

  it('ignores a tap on Add right after its place has moved, but not with TalkBack', async () => {
    const isSheetOpen = () => screen.queryByText('Up to 50 MB each') !== null
    refusals = { 'a.jpg': 'locked' }
    await openExpense()
    await addFiles(['a.jpg'])
    await press('Add a receipt')
    expect(isSheetOpen()).toBe(false)
    await settle(TAP_PAUSE)
    await press('Add a receipt')
    expect(isSheetOpen()).toBe(true)
  })

  it('counts every tap on Add with TalkBack on', async () => {
    isScreenReaderOn = true
    refusals = { 'a.jpg': 'locked' }
    await openExpense()
    await addFiles(['a.jpg'])
    await press('Add a receipt')
    expect(screen.getByText('Up to 50 MB each')).toBeOnTheScreen()
  })

  it('names the receipts in the question before a delete, and deletes them once Undo is gone', async () => {
    isHeld = () => true
    kept = [receipt(1), receipt(2)]
    await openExpense()
    await addFiles(['late.jpg'])
    await press('Delete expense')
    // With the one that is still being stored: it goes too.
    expect(screen.getByText(/, and its 3 receipts are deleted with it\.$/)).toBeOnTheScreen()
    await press('Delete')
    await act(() => hideToast())
    await settle()
    // One is still being stored: it goes with the others, once it is there.
    expect(removeFilesOfDeleted).not.toHaveBeenCalled()
    held['late.jpg']()
    await settle()
    expect(removeFilesOfDeleted).toHaveBeenCalledWith(undefined, 5)
  })

  it('does not take the Undo of another delete away with what it says', async () => {
    refusals = { 'a.jpg': 'locked' }
    isHeld = () => true
    await openExpense()
    await addFiles(['a.jpg'])
    await act(() => {
      showToast({ message: 'Expense deleted', action: { label: 'Undo', onPress: () => {} } })
    })
    held['a.jpg']()
    await settle()
    expect(screen.getByLabelText('Expense deleted')).toBeOnTheScreen()

    await press('Undo')
    expect(screen.getByLabelText(/^That PDF needs a password/)).toBeOnTheScreen()
  })

  it('shows the expense without receipts when they can’t be read', async () => {
    jest.mocked(fetchReceipts).mockRejectedValue(new Error('disk'))
    await openExpense()

    expect(screen.getByLabelText('₹5,539')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Add a receipt' })).toBeNull()
  })
})

describe('one receipt, opened', () => {
  beforeEach(() => {
    kept = [receipt(1), receipt(2, 'pdf'), receipt(3)]
  })

  it('opens from its small picture, once for two fast taps', async () => {
    const app = await openExpense()
    const preview = screen.getByRole('button', { name: 'Receipt 1 of 3, photo' })
    await fireEvent.press(preview)
    await fireEvent.press(preview)
    await settle()
    expect(app.getPathname()).toBe('/expense/5/receipt/1')
    expect(await shownPaper()).toBe('data:1')

    await press('Back')
    expect(app.getPathname()).toBe('/expense/5')
    // And again: only the second tap of the first time was ignored.
    await press('Receipt 3 of 3, photo')
    expect(app.getPathname()).toBe('/expense/5/receipt/3')
  })

  it.each([
    ['the Back on the screen', () => press('Back')],
    ['Android’s Back', pressAndroidBack],
  ])('goes to the expense with %s after a link opened it, and from there Home', async (_name, goBack) => {
    const app = await open('/expense/5/receipt/1')
    await goBack()
    await settle()
    expect(app.getPathname()).toBe('/expense/5')
    expect(screen.getByLabelText('₹5,539')).toBeOnTheScreen()

    await act(() => router.back())
    expect(app.getPathname()).toBe('/')
  })

  it.each(['/expense/5/receipt/9', '/expense/5/receipt/abc'])(
    'shows the expense for %s, which is not there',
    async (path) => {
      const app = await open(path)
      expect(app.getPathname()).toBe('/expense/5')
      expect(fetchReceiptPhoto).not.toHaveBeenCalled()
    }
  )

  it('shows the expense when it has no receipts', async () => {
    kept = []
    const app = await open('/expense/5/receipt/1')
    expect(app.getPathname()).toBe('/expense/5')
  })

  it.each(['/expense/5/receipt/1', '/expense/abc/receipt/1'])(
    'goes Home from %s when the expense is gone',
    async (path) => {
      jest.mocked(fetchExpenseDetail).mockResolvedValue(null)
      const app = await open(path)
      expect(app.getPathname()).toBe('/')
    }
  )

  it('goes Home when the expense is deleted on another screen, once the user is back on this one', async () => {
    const app = await openReceipt('Receipt 1 of 3, photo')
    await act(() => router.push('/(shared)/settings'))
    jest.mocked(fetchExpenseDetail).mockResolvedValue(null)
    await act(() => queryClient.invalidateQueries({ queryKey: ['expense-detail'] }))
    await settle()
    expect(app.getPathname()).toBe('/settings')

    await act(() => router.back())
    await settle()
    expect(app.getPathname()).toBe('/')
  })

  it('switches in the strip, and has only the one shown in memory', async () => {
    await openReceipt('Receipt 1 of 3, photo')
    await press('Receipt 3 of 3, photo')

    expect(screen.getByText('Receipt 3 of 3')).toBeOnTheScreen()
    expect(await shownPaper()).toBe('data:3')
    await press('Back')
    await act(() => router.back())
    await settle()
    expect(queryClient.getQueryCache().find({ queryKey: [EXPENSE_RECEIPTS_QUERY_KEY, 5] })).toBeUndefined()
  })

  it('says that it can’t be shown, and tries again', async () => {
    jest.mocked(fetchReceiptPhoto).mockRejectedValueOnce(new Error('gone'))
    await openReceipt('Receipt 1 of 3, photo')
    expect(screen.getByText('Rose can’t show this receipt right now.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled()

    await press('Try again')
    expect(await shownPaper()).toBe('data:1')
  })

  it('draws a PDF, names its page, and closes it with the screen', async () => {
    await openReceipt('Receipt 2 of 3, PDF')
    expect(screen.getByText('PDF · page 1 of 6 · added 12 Dec 2026')).toBeOnTheScreen()
    expect(jest.mocked(drawPage).mock.calls[0]).toEqual(['pdf-1', 0, expect.any(Number)])
    expect(closePdf).not.toHaveBeenCalled()

    await press('Back')
    expect(closePdf).toHaveBeenCalledWith('pdf-1')
  })

  it('closes a PDF that opens after the user has switched to another receipt', async () => {
    let opened = () => {}
    jest
      .mocked(openReceiptPdf)
      .mockImplementationOnce(
        () => new Promise((resolve) => (opened = () => resolve({ id: 'late', pages: [{ width: 1, height: 1 }] })))
      )
    await openReceipt('Receipt 2 of 3, PDF')
    expect(screen.getByLabelText('Loading the receipt')).toBeOnTheScreen()
    await press('Receipt 1 of 3, photo')
    opened()
    await settle()

    expect(closePdf).toHaveBeenCalledWith('late')
    expect(await shownPaper()).toBe('data:1')
  })
})

describe('Share', () => {
  beforeEach(() => {
    kept = [receipt(1)]
  })

  it('hands a copy to Android, and a second tap does nothing until that has taken it', async () => {
    let made = () => {}
    let taken = () => {}
    const copy = await makeShareCopy({} as never, 1)
    jest.mocked(makeShareCopy).mockClear()
    jest.mocked(makeShareCopy).mockImplementation(() => new Promise((resolve) => (made = () => resolve(copy))))
    jest.mocked(Sharing.shareAsync).mockImplementation(() => new Promise((resolve) => (taken = resolve)))
    await openReceipt('Receipt, photo')
    await press('Share')
    const preparing = screen.getByRole('button', { name: 'Preparing…' })
    expect(preparing).toBeDisabled()
    await fireEvent.press(preparing)
    made()
    await settle()

    expect(Sharing.shareAsync).toHaveBeenCalledWith(copy.uri, {
      mimeType: 'image/jpeg',
      dialogTitle: 'Share the receipt',
    })
    // The button reads Share again, under Android's sheet, which has not read the file yet.
    await press('Share')
    expect(makeShareCopy).toHaveBeenCalledTimes(1)

    taken()
    await settle()
    await press('Share')
    expect(makeShareCopy).toHaveBeenCalledTimes(2)
    made()
    await settle()
    taken()
    await settle()
  })

  it('says so when it can’t, and can be tried again', async () => {
    jest.mocked(makeShareCopy).mockRejectedValueOnce(new Error('no space'))
    await openReceipt('Receipt, photo')
    await press('Share')
    expect(screen.getByLabelText('Couldn’t share the receipt')).toBeOnTheScreen()
    await press('Share')
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['has left the screen', () => press('Back')],
    ['has left Rose', async () => void (AppState.currentState = 'background')],
  ])('opens nothing when the user %s while the copy is made', async (_name, leave) => {
    const copy = await makeShareCopy({} as never, 1)
    let made = () => {}
    jest.mocked(makeShareCopy).mockImplementation(() => new Promise((resolve) => (made = () => resolve(copy))))
    await openReceipt('Receipt, photo')
    await press('Share')
    await leave()
    made()
    await settle()
    expect(Sharing.shareAsync).not.toHaveBeenCalled()
  })
})

describe('the bin', () => {
  beforeEach(() => {
    kept = [receipt(1), receipt(2), receipt(3)]
  })

  async function remove() {
    await press('Remove this receipt')
    await press('Remove')
  }

  it('asks, and Cancel keeps it', async () => {
    await openReceipt('Receipt 2 of 3, photo')
    await press('Remove this receipt')
    expect(screen.getByText(/^The ₹5,539 expense stays\./)).toBeOnTheScreen()
    await press('Cancel')
    expect(removeReceipt).not.toHaveBeenCalled()
    expect(screen.getByText('Receipt 2 of 3')).toBeOnTheScreen()
  })

  it('shows the one that takes its place, then the one before the last, then the expense', async () => {
    const app = await openReceipt('Receipt 2 of 3, photo')
    await remove()
    expect(screen.getByText('Receipt 2 of 2')).toBeOnTheScreen()
    expect(await shownPaper()).toBe('data:3')
    expect(announce).toHaveBeenLastCalledWith('Receipt removed. Receipt 2 of 2, a photo, added 12 December 2026')

    await remove()
    expect(screen.getByText('Receipt')).toBeOnTheScreen()
    expect(await shownPaper()).toBe('data:1')

    await remove()
    expect(announce).toHaveBeenLastCalledWith('Receipt removed')
    expect(app.getPathname()).toBe('/expense/5')
    expect(screen.getByRole('button', { name: 'Add a receipt' })).toBeOnTheScreen()
    // The question said that it can't be undone.
    expect(screen.queryByTestId('toast')).toBeNull()
    expect(jest.mocked(removeReceipt).mock.calls.map(([, id]) => id)).toEqual([2, 3, 1])
  })

  it('removes one for two taps on Remove', async () => {
    let done = () => {}
    jest.mocked(removeReceipt).mockImplementation(() => new Promise((resolve) => (done = resolve)))
    await openReceipt('Receipt 2 of 3, photo')
    await remove()
    await press('Remove')
    expect(removeReceipt).toHaveBeenCalledTimes(1)
    done()
    await settle()
  })

  it('says so when it can’t be removed, and still shows it', async () => {
    jest.mocked(removeReceipt).mockRejectedValue(new Error('disk'))
    await openReceipt('Receipt 2 of 3, photo')
    await remove()
    expect(screen.getByLabelText('Couldn’t remove the receipt')).toBeOnTheScreen()
    expect(screen.queryByText('Remove this receipt?')).toBeNull()
    expect(screen.getByText('Receipt 2 of 3')).toBeOnTheScreen()
  })
})

describe('in a build where receipts are off', () => {
  beforeEach(() => {
    mockIsOn = false
    kept = [receipt(1)]
  })

  it('shows the expense as it was, and reads nothing', async () => {
    await openExpense()
    expect(screen.getByLabelText('₹5,539')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /receipt/i })).toBeNull()
    await press('Delete expense')
    expect(screen.getByText(/It comes off your totals straight away\.$/)).toBeOnTheScreen()
    expect(fetchReceipts).not.toHaveBeenCalled()
  })

  it('shows the expense for a link to a receipt', async () => {
    const app = await open('/expense/5/receipt/1')
    expect(app.getPathname()).toBe('/expense/5')
    expect(fetchReceiptPhoto).not.toHaveBeenCalled()
  })
})
