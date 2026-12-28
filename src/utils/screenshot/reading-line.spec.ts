import { readingLine } from './reading-line'

const date = new Date(2026, 11, 28, 9, 12)

it.each([
  [{ merchant: 'Blue Tokai Coffee', amount: 480, date }, 'Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM'],
  [{ merchant: 'Blue Tokai Coffee', amount: 480.5, status: 'Failed' }, 'Blue Tokai Coffee, ₹480.50, Failed'],
  [{ merchant: 'Blue Tokai Coffee', amount: null, date }, 'Blue Tokai Coffee, 28 Dec 2026, 9:12 AM'],
  [{ merchant: null, amount: 480 }, '₹480'],
  [{}, ''],
])('says what was read, and leaves out what was not', (reading, line) => {
  expect(readingLine(reading)).toBe(line)
})
