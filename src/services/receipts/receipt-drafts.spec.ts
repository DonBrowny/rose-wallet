import type { StoredReceipt } from '@/services/database/receipts-repository'
import { storeInTurn } from './add-receipts'
import { createDraftReceipts } from './receipt-drafts'
import { deletePlainCopy } from './receipt-copies'
import { discardStoredReceipt } from './store-receipt'

// How many a form can hold. What else it does is in manual-entry-receipts.spec.tsx, with real files.
jest.mock('./add-receipts', () => ({ storeInTurn: jest.fn() }))
jest.mock('./receipts', () => ({ readStoredPreview: async () => null }))
jest.mock('./receipt-copies', () => ({ deletePlainCopy: jest.fn() }))
jest.mock('./store-receipt', () => ({ discardStoredReceipt: jest.fn() }))

let form: ReturnType<typeof createDraftReceipts>
let made = 0

beforeEach(async () => {
  jest.clearAllMocks()
  jest
    .mocked(storeInTurn)
    .mockImplementation(async () => ({ status: 'stored', stored: { file: `${++made}` } as StoredReceipt }))
  form = createDraftReceipts()
  form.open()
  for (let count = 0; count < 5; count++) await form.add({ uri: 'content://a' })
})

const count = () => form.store.getState().drafts.length + form.store.getState().adding

it('takes no sixth, says so, and deletes a photo that it can’t take', async () => {
  expect(await form.add({ uri: 'file:///photo' })).toEqual({ status: 'refused', reason: 'no-room' })
  expect(await form.add({ uri: 'content://a' })).toEqual({ status: 'refused', reason: 'no-room' })
  expect(jest.mocked(deletePlainCopy).mock.calls).toEqual([['file:///photo']])
  expect(count()).toBe(5)
})

it('counts one that is still being stored', async () => {
  form.takeOff(1)
  void form.add({ uri: 'content://a' })
  expect(form.room()).toBe(0)
  expect(await form.add({ uri: 'content://b' })).toEqual({ status: 'refused', reason: 'no-room' })
})

it('puts none back once another has its place, and deletes its files', async () => {
  const taken = form.takeOff(3)!
  await form.add({ uri: 'content://a' })
  expect(form.putBack(taken)).toBe(false)
  expect(discardStoredReceipt).toHaveBeenCalledWith(taken.stored)
  expect(count()).toBe(5)
})
