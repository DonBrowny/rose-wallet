import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type { StatementCell } from '@/utils/statement/types'
import * as fs from 'fs'
import * as path from 'path'
import * as XLSX from 'xlsx'
import {
  FIXTURE_PASSWORD,
  FIXTURE_TEMPLATE,
  fixtureSheetRows,
  fixtureTextRows,
} from './fixtures/statement-sheet-fixture'
import { nodeStatementCrypto } from './node-statement-crypto'
import { readStatementSheet } from './read-statement-sheet'

// The encrypted fixtures hold the same synthetic statement, encrypted with
// officecrypto-tool (an independent ECMA-376 implementation): Agile (SHA-512, AES-256)
// and Standard. Password: FIXTURE_PASSWORD.
const FIXTURES = path.join(__dirname, 'fixtures')
const OPTIONS = { crypto: nodeStatementCrypto }

const EXPECTED = [
  {
    date: '2026-03-02',
    narration: 'UPI/DR/412345678901/SUNRISE DAIRY/EXMP/payee@okexmp/Payment',
    ref: '4002123456789012',
    amount: 120,
    type: 'debit',
  },
  {
    date: '2026-03-05',
    narration: 'POS 1234XXXXXX5678 CAFÉ RIVERSIDE',
    ref: '4002123456789013',
    amount: 450.5,
    type: 'debit',
  },
  {
    date: '2026-03-07',
    narration: 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD-EXMPN52026030700001',
    ref: '4002123456789014',
    amount: 50000,
    type: 'credit',
  },
  {
    date: '2026-03-11',
    narration: 'ATM WDL ATM CASH 1234 EXAMPLE ROAD',
    ref: '4002123456789015',
    amount: 2000,
    type: 'debit',
  },
  {
    date: '2026-03-12',
    narration: 'UPI/DR/412345678902/GREEN GROCERS/EXMP/shop@okexmp/₹ note',
    ref: '4002123456789016',
    amount: 1234.56,
    type: 'debit',
  },
]

function workbookBytes(bookType: XLSX.BookType): Uint8Array {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(fixtureSheetRows(), { cellDates: true }), 'Statement')
  return new Uint8Array(XLSX.write(workbook, { type: 'array', bookType, cellDates: true }))
}

function textBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const VARIANTS: Record<string, () => Uint8Array> = {
  'xls (BIFF8)': () => workbookBytes('biff8'),
  'xlsx (also when named .xls)': () => workbookBytes('xlsx'),
  csv: () =>
    textBytes(
      fixtureTextRows()
        .map((row) => row.map(csvField).join(','))
        .join('\r\n')
    ),
  'xls that is really TSV text': () =>
    textBytes(
      fixtureTextRows()
        .map((row) => row.join('\t'))
        .join('\n')
    ),
  'xls that is really HTML': () =>
    textBytes(
      `<html><head><meta charset="utf-8"></head><body><table>${fixtureTextRows()
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
        .join('')}</table></body></html>`
    ),
}

function parse(rows: StatementCell[][]) {
  const result = parseStatementRows(rows, FIXTURE_TEMPLATE)
  if (!result.ok) throw new Error(`parse failed: ${result.error.code}`)
  return { meta: result.meta, rows: result.rows.map(({ rowIndex, ...row }) => row) }
}

function fixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)))
}

describe('readStatementSheet', () => {
  describe.each(Object.entries(VARIANTS))('%s', (_kind, bytes) => {
    it('reads to the same transactions as the original', async () => {
      const result = await readStatementSheet(bytes(), OPTIONS)

      if (!result.ok) throw new Error(result.error.message)
      expect(parse(result.rows)).toEqual({ meta: { accountNumber: '4321' }, rows: EXPECTED })
    })
  })

  it('keeps day-first dates and 16-digit refs in a CSV exactly', async () => {
    const result = await readStatementSheet(VARIANTS.csv(), OPTIONS)

    if (!result.ok) throw new Error(result.error.message)
    expect(result.rows[4].slice(0, 3)).toEqual(['02/03/2026', EXPECTED[0].narration, '4002123456789012'])
  })

  it('reads a CSV that is not UTF-8 (Windows-1252) as SheetJS does', async () => {
    const csv = 'Txn Date,Narration,Ref No,Debit,Credit\n05/03/2026,POS CAF\xc9 RIVERSIDE,4002123456789013,450.50,\n'
    const bytes = Uint8Array.from(csv, (char) => char.charCodeAt(0))

    const result = await readStatementSheet(bytes, OPTIONS)

    if (!result.ok) throw new Error(result.error.message)
    expect(result.rows[1][1]).toBe('POS CAFÉ RIVERSIDE')
  })

  it('reads every sheet name and the sheet asked for', async () => {
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['cover']]), 'Cover')
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet(fixtureSheetRows(), { cellDates: true }),
      'Statement'
    )
    const bytes = new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx', cellDates: true }))

    const result = await readStatementSheet(bytes, { ...OPTIONS, sheet: 1 })

    if (!result.ok) throw new Error(result.error.message)
    expect(result.sheetNames).toEqual(['Cover', 'Statement'])
    expect(parse(result.rows).rows).toEqual(EXPECTED)
  })

  describe('password-protected files', () => {
    it('decrypts an Agile-encrypted xlsx with the right password', async () => {
      const result = await readStatementSheet(fixture('agile-encrypted.xlsx'), {
        ...OPTIONS,
        password: FIXTURE_PASSWORD,
      })

      if (!result.ok) throw new Error(result.error.message)
      expect(parse(result.rows)).toEqual({ meta: { accountNumber: '4321' }, rows: EXPECTED })
    })

    it('reports a wrong password', async () => {
      const result = await readStatementSheet(fixture('agile-encrypted.xlsx'), { ...OPTIONS, password: 'not-it' })

      expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'wrong-password' }) })
    })

    it('asks for a password when none is given', async () => {
      const result = await readStatementSheet(fixture('agile-encrypted.xlsx'), OPTIONS)

      expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'password-required' }) })
    })

    it('keeps no password or key from an earlier read', async () => {
      await readStatementSheet(fixture('agile-encrypted.xlsx'), { ...OPTIONS, password: FIXTURE_PASSWORD })

      const again = await readStatementSheet(fixture('agile-encrypted.xlsx'), OPTIONS)

      expect(again).toEqual({ ok: false, error: expect.objectContaining({ code: 'password-required' }) })
    })

    it('reports Standard encryption as unsupported, without asking for a password', async () => {
      const withoutPassword = await readStatementSheet(fixture('standard-encrypted.xlsx'), OPTIONS)
      const withPassword = await readStatementSheet(fixture('standard-encrypted.xlsx'), {
        ...OPTIONS,
        password: FIXTURE_PASSWORD,
      })

      expect(withoutPassword).toEqual({ ok: false, error: expect.objectContaining({ code: 'unsupported-encryption' }) })
      expect(withPassword).toEqual(withoutPassword)
    })

    it('runs the password spin loop once per attempt', async () => {
      const spinHash = jest.fn(nodeStatementCrypto.spinHash)

      await readStatementSheet(fixture('agile-encrypted.xlsx'), {
        crypto: { ...nodeStatementCrypto, spinHash },
        password: FIXTURE_PASSWORD,
      })

      expect(spinHash).toHaveBeenCalledTimes(1)
      expect(spinHash.mock.calls[0][3]).toBe(100000)
    })
  })

  describe('unreadable input', () => {
    it('reports an empty file', async () => {
      expect(await readStatementSheet(new Uint8Array(), OPTIONS)).toEqual({
        ok: false,
        error: expect.objectContaining({ code: 'unreadable' }),
      })
    })

    it('reports a sheet that does not exist', async () => {
      expect(await readStatementSheet(workbookBytes('xlsx'), { ...OPTIONS, sheet: 3 })).toEqual({
        ok: false,
        error: expect.objectContaining({ code: 'unreadable' }),
      })
    })
  })
})
