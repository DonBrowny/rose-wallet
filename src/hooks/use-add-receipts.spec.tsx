import { fetchExpenseDetail } from '@/services/database/transactions-repository'
import { deletePlainCopy } from '@/services/receipts/receipt-copies'
import { keepReceipts } from '@/services/receipts/receipts'
import { takePhoto, takeWaitingPhoto } from '@/services/receipts/take-photo'
import { settle } from '@/test-utils/settle'
import type { ExpenseDetail } from '@/types/expense'
import type { KeepReceiptResult, ReceiptRefusal } from '@/types/receipt-store'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { useAddReceipts, useWaitingPhoto } from './use-add-receipts'

// A photo whose screen is gone. Adding while the expense is open is in receipt-screen.spec.tsx.
let mockIsOn = true
jest.mock('@/utils/receipt/receipts-on', () => ({
  get RECEIPTS_ON() {
    return mockIsOn
  },
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => 'db' }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/receipts-repository')
jest.mock('@/services/receipts/receipts', () => ({ keepReceipts: jest.fn(), fetchReceipts: jest.fn() }))
jest.mock('@/services/receipts/receipt-copies', () => ({ deletePlainCopy: jest.fn() }))
jest.mock('@/services/receipts/choose-files', () => ({ chooseFiles: jest.fn() }))
jest.mock('@/services/receipts/take-photo', () => ({ takePhoto: jest.fn(), takeWaitingPhoto: jest.fn() }))

const PHOTO = { uri: 'file:///no_backup/receipt-copies/photo' }
const EXPENSE = {
  id: 5,
  amount: 5539,
  merchantName: 'Kaveri Electronics',
  categoryName: 'Shopping',
  source: 'manual',
} as ExpenseDetail
const KEPT = {
  status: 'kept',
  receipt: { id: 1, kind: 'photo', image: null, addedAt: new Date() },
} as KeepReceiptResult
const TOLD = 'Your photo is with Kaveri Electronics · ₹5,539'
const refused = (reason: ReceiptRefusal): KeepReceiptResult => ({ status: 'refused', reason })

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  mockIsOn = true
  storage.set(MMKV_KEYS.RECEIPTS.PHOTO_FOR, 5)
  jest.mocked(takeWaitingPhoto).mockResolvedValue(PHOTO)
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(keepReceipts).mockResolvedValue([KEPT])
  queryClient = new QueryClient()
})
afterEach(async () => {
  await act(() => hideToast())
  queryClient.clear()
})

function WaitingPhoto() {
  useWaitingPhoto()
  return null
}

/** The main window starts. */
async function start() {
  await render(
    <QueryClientProvider client={queryClient}>
      <WaitingPhoto />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

it('keeps the photo that waited with the expense it was taken for, and says so', async () => {
  await start()
  expect(keepReceipts).toHaveBeenCalledTimes(1)
  expect(keepReceipts).toHaveBeenCalledWith('db', 5, [PHOTO], expect.anything())
  expect(screen.getByLabelText(TOLD)).toBeTruthy()
})

it('calls an expense that was typed in without a name by its category', async () => {
  jest.mocked(fetchExpenseDetail).mockResolvedValue({ ...EXPENSE, merchantName: 'Unknown' })
  await start()
  expect(screen.getByLabelText('Your photo is with Shopping · ₹5,539')).toBeTruthy()
})

it('does nothing when none waits', async () => {
  jest.mocked(takeWaitingPhoto).mockResolvedValue(null)
  await start()
  expect(keepReceipts).not.toHaveBeenCalled()
  expect(deletePlainCopy).not.toHaveBeenCalled()
  expect(screen.queryByTestId('toast')).toBeNull()
})

it.each([
  ['is gone', () => jest.mocked(fetchExpenseDetail).mockResolvedValue(null)],
  ['is not known', () => void storage.remove(MMKV_KEYS.RECEIPTS.PHOTO_FOR)],
])('deletes the photo when its expense %s, and says nothing', async (_name, arrange) => {
  arrange()
  await start()
  expect(deletePlainCopy).toHaveBeenCalledWith(PHOTO.uri)
  expect(keepReceipts).not.toHaveBeenCalled()
  expect(screen.queryByTestId('toast')).toBeNull()
})

it('says nothing of a photo that is not whole', async () => {
  jest.mocked(keepReceipts).mockResolvedValue([refused('unreadable')])
  await start()
  expect(screen.queryByTestId('toast')).toBeNull()
})

it('says that the phone is full: the user can take it again', async () => {
  jest.mocked(keepReceipts).mockResolvedValue([refused('phone-full')])
  await start()
  expect(screen.getByLabelText(/^This phone is short of space/)).toBeTruthy()
})

it('starts the app all the same when the photo can’t be read', async () => {
  jest.mocked(takeWaitingPhoto).mockRejectedValue(new Error('no module'))
  await start()
  expect(console.warn).toHaveBeenCalled()
})

it('leaves the photo alone in a build where receipts are off', async () => {
  mockIsOn = false
  await start()
  expect(takeWaitingPhoto).not.toHaveBeenCalled()
})

it('keeps a photo whose screen went while the camera was open, and says so where the user is', async () => {
  jest.mocked(takeWaitingPhoto).mockResolvedValue(null)
  let taken = (_: typeof PHOTO) => {}
  jest.mocked(takePhoto).mockReturnValue(new Promise((resolve) => (taken = resolve)))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const { result, unmount } = await renderHook(() => useAddReceipts(5, 0), { wrapper })
  void result.current.takePhoto()
  // "Don't keep activities": Android ends the window, and makes another one, which starts at Home.
  await unmount()
  await start()
  taken(PHOTO)
  await settle()

  expect(keepReceipts).toHaveBeenCalledWith('db', 5, [PHOTO], expect.anything())
  expect(screen.getByLabelText(TOLD)).toBeTruthy()
})
