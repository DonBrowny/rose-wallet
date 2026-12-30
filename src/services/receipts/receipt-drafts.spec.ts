import { takeInTurn } from './add-receipts'
import { createDraftReceipts } from './receipt-drafts'
import { deletePlainCopy } from './receipt-copies'
import type { TakenInFile } from './receipts'

// How many a form can hold. What else it does is in manual-entry-receipts.spec.tsx, with real files.
jest.mock('./add-receipts', () => ({ takeInTurn: jest.fn() }))
jest.mock('./receipt-copies', () => ({ deletePlainCopy: jest.fn() }))

let form: ReturnType<typeof createDraftReceipts>
let made = 0

beforeEach(async () => {
  jest.clearAllMocks()
  jest
    .mocked(takeInTurn)
    .mockImplementation(async () => ({ status: 'taken', checked: { uri: `file:///copy-${++made}` } }) as TakenInFile)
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

it('puts none back once another has its place, and deletes its copy', async () => {
  const taken = form.takeOff(3)!
  await form.add({ uri: 'content://a' })
  expect(form.putBack(taken)).toBe(false)
  expect(jest.mocked(deletePlainCopy).mock.calls).toEqual([[taken.checked.uri]])
  expect(count()).toBe(5)
})
