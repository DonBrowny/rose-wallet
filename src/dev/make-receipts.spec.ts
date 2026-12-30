import { expensesToGive } from './make-receipts'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/receipts/receipts', () => ({ keepStoredReceipt: jest.fn() }))
jest.mock('@/services/receipts/store-receipt', () => ({ storeReceipt: jest.fn() }))
jest.mock('@/services/receipts/receipt-copies', () => ({ createReceiptCopy: jest.fn() }))

it.each([
  ['2:3,5', [2, 2, 2, 5]],
  ['101-103,7', [101, 102, 103, 7]],
  ['1-2:2', [1, 1, 2, 2]],
])('reads "%s"', (of, ids) => {
  expect(expensesToGive(of)).toEqual(ids)
})

it.each(['', 'x', '3:6', '5-2', '1,,2'])('refuses "%s"', (of) => {
  expect(() => expensesToGive(of)).toThrow('Not a list of expenses')
})
