import { parseCsv } from '@/test-utils/parse-csv'
import { csvText, expensesCsv, exportFileName, isoDate, isoTime, plainAmount, type ExportRow } from './expenses-csv'

function row(overrides: Partial<ExportRow> = {}): ExportRow {
  return {
    occurredAt: new Date(2026, 11, 21, 14, 9),
    merchantName: 'Corner Dairy',
    categoryName: 'Groceries',
    amount: 120,
    type: 'debit',
    source: 'sms',
    bank: 'HDFC',
    account: '4412',
    ...overrides,
  }
}

function lines(rows: ExportRow[]): string[][] {
  return parseCsv(expensesCsv(rows))
}

describe('expensesCsv', () => {
  it('writes a header and one row per transaction, in the order given', () => {
    expect(lines([row(), row({ merchantName: 'Swiggy', amount: 480 })])).toEqual([
      ['Date', 'Time', 'Merchant', 'Category', 'Amount', 'Type', 'Source', 'Bank', 'Account'],
      ['2026-12-21', '14:09', 'Corner Dairy', 'Groceries', '120', 'Expense', 'SMS', 'HDFC', 'XX4412'],
      ['2026-12-21', '14:09', 'Swiggy', 'Groceries', '480', 'Expense', 'SMS', 'HDFC', 'XX4412'],
    ])
  })

  it('starts with a byte order mark and ends every line with CRLF', () => {
    const csv = expensesCsv([row()])

    expect(csv.startsWith('\uFEFFDate,Time,')).toBe(true)
    expect(csv.endsWith('XX4412\r\n')).toBe(true)
    expect(csv.split('\r\n')).toHaveLength(3)
  })

  it('writes only the header when there is nothing to export', () => {
    expect(lines([])).toEqual([['Date', 'Time', 'Merchant', 'Category', 'Amount', 'Type', 'Source', 'Bank', 'Account']])
  })

  it('keeps names with commas, quotes and line breaks whole', () => {
    const merchant = 'Rajan "RD" Dairy, Pune\nShop 4'
    const category = 'Food, drinks\r\n& "treats"'

    const [, cells] = lines([row({ merchantName: merchant, categoryName: category, bank: 'Bank, of "India"' })])

    expect(cells).toHaveLength(9)
    expect(cells.slice(2, 4)).toEqual([merchant, category])
    expect(cells[7]).toBe('Bank, of "India"')
  })

  it('writes money in, each source, and what is not known as empty cells', () => {
    const rows = lines([
      row({ type: 'credit', source: 'statement', merchantName: null, categoryName: null, bank: null, account: null }),
      row({ source: 'manual', bank: '  ', account: ' ' }),
      row({ source: 'email' }),
      row({ source: 'screenshot' }),
    ]).slice(1)

    expect(rows.map((cells) => cells.slice(2))).toEqual([
      ['', 'Uncategorized', '120', 'Money in', 'Statement', '', ''],
      ['Corner Dairy', 'Groceries', '120', 'Expense', 'Typed', '', ''],
      ['Corner Dairy', 'Groceries', '120', 'Expense', 'Email', 'HDFC', 'XX4412'],
      ['Corner Dairy', 'Groceries', '120', 'Expense', 'Screenshot', 'HDFC', 'XX4412'],
    ])
  })
})

describe('isoDate and isoTime', () => {
  it('write the local day and time, so a late-night expense keeps its day', () => {
    const lateNight = new Date(2026, 0, 5, 23, 59, 59)

    expect(isoDate(lateNight)).toBe('2026-01-05')
    expect(isoTime(lateNight)).toBe('23:59')
    expect(isoTime(new Date(2026, 0, 6, 0, 1))).toBe('00:01')
  })
})

describe('plainAmount', () => {
  it.each([
    [120, '120'],
    [2499.5, '2499.5'],
    [1234567.89, '1234567.89'],
    [0.1 + 0.2, '0.3'],
    [99.999, '100'],
  ])('writes %p as %p', (amount, text) => {
    expect(plainAmount(amount)).toBe(text)
  })
})

describe('csvText', () => {
  it.each([
    ['=HYPERLINK("http://x")', `"'=HYPERLINK(""http://x"")"`],
    ['+91 Store', "'+91 Store"],
    ['-Refund', "'-Refund"],
    ['@home', "'@home"],
    ['Plain', 'Plain'],
  ])('keeps %p from running as a formula', (value, cell) => {
    expect(csvText(value)).toBe(cell)
  })

  it('writes nothing for an empty or missing value', () => {
    expect(csvText(null)).toBe('')
    expect(csvText(undefined)).toBe('')
    expect(csvText('')).toBe('')
  })
})

describe('exportFileName', () => {
  it("names the file after today's date", () => {
    expect(exportFileName(new Date(2026, 11, 21, 23, 30))).toBe('rose-wallet-expenses-2026-12-21.csv')
  })
})
