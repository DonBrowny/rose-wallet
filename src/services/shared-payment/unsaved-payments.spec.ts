import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReadPayment } from '@/types/read-payment'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook } from '@testing-library/react-native'
import {
  forgetUnsaved,
  noteUnsaved,
  receiptOf,
  showUnsaved,
  useShownUnsaved,
  type UnsavedPayment,
} from './unsaved-payments'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

const KEY = MMKV_KEYS.SHARE.UNSAVED_PAYMENTS
const payment = (receipt: string, amount = 640): UnsavedPayment => ({ receipt, merchant: 'Book Nook', amount })

async function shown() {
  const { result } = await renderHook(() => useShownUnsaved())
  return result.current
}

beforeEach(() => {
  storage.clearAll()
  setEncryptionSecret(generateSecret())
})

afterEach(async () => {
  const receipts = (await shown()).map(({ receipt }) => receipt)
  await act(async () => receipts.forEach(forgetUnsaved))
})

it('waits on the phone encrypted, and leaves nothing there once it is shown', async () => {
  noteUnsaved(payment('a'))
  noteUnsaved(payment('b', 45.5))
  expect(storage.getString(KEY)).not.toMatch(/Book|amount|receipt/)
  expect(await shown()).toEqual([])

  showUnsaved()
  expect(storage.contains(KEY)).toBe(false)
  expect(await shown()).toEqual([payment('a'), payment('b', 45.5)])
})

it('has a receipt once, however often it failed', async () => {
  noteUnsaved(payment('a'))
  noteUnsaved(payment('a', 650))
  showUnsaved()
  noteUnsaved(payment('a', 660))
  showUnsaved()
  expect(await shown()).toEqual([payment('a', 660)])
})

it('forgets one that is saved after all, waiting or shown, and keeps the others', async () => {
  noteUnsaved(payment('a'))
  noteUnsaved(payment('b'))
  forgetUnsaved('a')
  showUnsaved()
  expect(await shown()).toEqual([payment('b')])
  forgetUnsaved('b')
  expect(await shown()).toEqual([])
})

it('leaves no key behind when the last one goes', () => {
  noteUnsaved(payment('a'))
  forgetUnsaved('a')
  expect(storage.contains(KEY)).toBe(false)
})

it('shows nothing for what can’t be read any more', async () => {
  noteUnsaved(payment('a'))
  setEncryptionSecret(generateSecret())
  showUnsaved()
  expect(await shown()).toEqual([])
  expect(storage.contains(KEY)).toBe(false)
})

it('knows a receipt by what was read in it', () => {
  const read = { app: 'gpay', merchant: 'Book Nook', amount: 640, date: new Date(2026, 10, 9), reference: '1' }
  const receipt = receiptOf(read as ReadPayment)
  expect(receiptOf({ ...read, doubts: [] } as unknown as ReadPayment)).toBe(receipt)
  expect(receiptOf({ ...read, reference: '2' } as ReadPayment)).not.toBe(receipt)
})
