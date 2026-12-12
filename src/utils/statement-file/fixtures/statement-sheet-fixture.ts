import type { StatementCell, StatementTemplate } from '@/utils/statement/types'

// A synthetic bank statement: made-up names, refs and amounts. The day-first dates all
// have a day of 12 or less, so a month-first misreading would change them, and the refs
// are 16 digits, which lose digits when read as numbers.

export const FIXTURE_PASSWORD = 'rose-test-password'

export const FIXTURE_TEMPLATE: StatementTemplate = {
  id: 'fixture-bank',
  name: 'Fixture Bank',
  bank: 'Fixture Bank',
  columns: [
    { role: 'date', header: 'Txn Date', format: 'dd/MM/yyyy' },
    { role: 'narration', header: 'Narration' },
    { role: 'ref', header: 'Ref No' },
    { role: 'debit', header: 'Debit' },
    { role: 'credit', header: 'Credit' },
  ],
  meta: [{ field: 'accountNumber', label: 'Account Number' }],
}

const HEADER = ['Txn Date', 'Narration', 'Ref No', 'Debit', 'Credit', 'Balance']

// [day, month, narration, ref, debit, credit, balance]
const TRANSACTIONS: [number, number, string, string, number | null, number | null, number][] = [
  [2, 3, 'UPI/DR/412345678901/SUNRISE DAIRY/EXMP/payee@okexmp/Payment', '4002123456789012', 120, null, 9880],
  [5, 3, 'POS 1234XXXXXX5678 CAFÉ RIVERSIDE', '4002123456789013', 450.5, null, 9429.5],
  [7, 3, 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD-EXMPN52026030700001', '4002123456789014', null, 50000, 59429.5],
  [11, 3, 'ATM WDL ATM CASH 1234 EXAMPLE ROAD', '4002123456789015', 2000, null, 57429.5],
  [12, 3, 'UPI/DR/412345678902/GREEN GROCERS/EXMP/shop@okexmp/₹ note', '4002123456789016', 1234.56, null, 56194.94],
]

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * The statement as a spreadsheet writer would store it: account details above the
 * table, real date cells and number cells. Dates are local midnight, as Excel stores them.
 */
export function fixtureSheetRows(): StatementCell[][] {
  return [
    ['Account Name', ':', 'Test User'],
    ['Account Number', ':', 'XXXXXXX4321'],
    [],
    HEADER,
    ...TRANSACTIONS.map(([day, month, narration, ref, debit, credit, balance]) => [
      new Date(2026, month - 1, day),
      narration,
      ref,
      debit,
      credit,
      balance,
    ]),
  ]
}

/** The same statement as text cells, as a CSV, TSV or HTML export holds it. */
export function fixtureTextRows(): string[][] {
  return [
    ['Account Name', ':', 'Test User'],
    ['Account Number', ':', 'XXXXXXX4321'],
    [],
    HEADER,
    ...TRANSACTIONS.map(([day, month, narration, ref, debit, credit, balance]) => [
      `${pad(day)}/${pad(month)}/2026`,
      narration,
      ref,
      debit === null ? '' : debit.toFixed(2),
      credit === null ? '' : credit.toFixed(2),
      balance.toFixed(2),
    ]),
  ]
}
