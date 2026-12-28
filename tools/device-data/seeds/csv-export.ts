// For the CSV export (#111): names a CSV has to quote (a comma, quotes, a line break), money in, every source, a
// statement row that takes its bank and account from the statement, an account with a leading zero, an expense older
// than History's six months, and what is not exported: a deleted expense and a transfer between own accounts.
// history-export-seeded.yaml exports it, and the csv-export check reads the file against the database.
import { monthsAgo, recent, thisMonth } from '../relative-date'
import type { Seed } from '../seed-types'

/** The merchants whose names a CSV has to quote, as the check expects to read them back. */
export const QUOTED_MERCHANTS = ['Rajan "RD" Dairy, Pune', 'Shop 4\nMG Road']
/** A category name with a comma, an ampersand and quotes. */
export const QUOTED_CATEGORY = 'Food, drinks & "treats"'
/** Merchants of the rows that are not exported: a deleted expense and a transfer. */
export const NOT_EXPORTED_MERCHANTS = ['Deleted Dhaba', 'HDFC Credit Card']
/** Rows in the file: every transaction but the deleted one and the transfer. */
export const EXPORTED_ROWS = 8

const categories = [
  { id: 1, name: QUOTED_CATEGORY, favorite: true, look: { icon: 'utensils', slot: 0 } },
  { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
  { id: 3, name: 'Bills', favorite: true, look: { icon: 'receipt', slot: 3 } },
  { id: 4, name: 'Other', look: { icon: null, slot: 1 } },
]

const merchants = [
  { id: 1, name: QUOTED_MERCHANTS[0], categoryId: 2 },
  { id: 2, name: QUOTED_MERCHANTS[1], categoryId: 1 },
  { id: 3, name: 'Airtel', categoryId: 3 },
  { id: 4, name: 'Acme Payroll' },
  { id: 5, name: 'Corner Kirana' },
  { id: 6, name: NOT_EXPORTED_MERCHANTS[0], categoryId: 1 },
  { id: 7, name: NOT_EXPORTED_MERCHANTS[1] },
]

const statements = [
  {
    id: 1,
    templateId: 'default-sbi',
    templateName: 'SBI savings',
    bank: 'SBI',
    account: '0042',
    fileName: 'sbi-statement.xlsx',
  },
]

export const csvExport: Seed = {
  name: 'csv-export',
  description: 'For the CSV export: names to quote, money in, every source, a deleted expense and a transfer.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories,
    merchants,
    statements,
    transactions: [
      { id: 1, amount: 480, merchantId: 1, categoryId: 2, at: recent(1), source: 'sms', bank: 'HDFC', account: '4412' },
      { id: 2, amount: 1520.5, merchantId: 2, categoryId: 1, at: thisMonth(1, '23:59'), source: 'manual' },
      { id: 3, amount: 85000, type: 'credit', merchantId: 4, categoryId: 4, at: thisMonth(1, '10:00'), source: 'sms' },
      {
        id: 4,
        amount: 2499,
        merchantId: 3,
        categoryId: 3,
        at: monthsAgo(1, 5, '08:30'),
        source: 'statement',
        statementId: 1,
      },
      { id: 5, amount: 640, merchantId: 5, categoryId: null, at: monthsAgo(2, 12, '18:45'), source: 'manual' },
      {
        id: 6,
        amount: 999,
        merchantId: 6,
        categoryId: 1,
        at: monthsAgo(1, 9, '13:00'),
        source: 'manual',
        deleted: true,
      },
      {
        id: 7,
        amount: 12000,
        merchantId: 7,
        categoryId: 4,
        at: monthsAgo(1, 10, '12:00'),
        source: 'sms',
        isTransfer: true,
      },
      { id: 10, amount: 315, merchantId: 5, categoryId: 2, at: monthsAgo(2, 14, '18:40'), source: 'screenshot' },
      // Older than History's six months: the export has every expense.
      { id: 8, amount: 350, merchantId: 1, categoryId: 2, at: monthsAgo(8, 3, '07:15'), source: 'sms' },
      {
        id: 9,
        amount: 25000,
        type: 'credit',
        merchantId: 4,
        categoryId: 4,
        at: monthsAgo(8, 1, '09:00'),
        source: 'sms',
      },
    ],
  },
}
