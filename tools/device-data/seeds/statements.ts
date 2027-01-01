// For Statement templates and Past imports (#120): two templates of the user's own, one a copy of the built-in HDFC
// savings account, and two past imports, with an SMS and a manual expense that undoing an import leaves alone.
// statement-templates-seeded.yaml, past-imports-seeded.yaml and template-builder-known-headings.yaml run on it; the
// past-imports-undo and statement-templates checks read the database afterwards. Every name, file and number is
// invented.
import { defaultTemplates } from '@/utils/statement/default-templates'
import { lastMonth, recent } from '../relative-date'
import type { Seed, SeedTemplate } from '../seed-types'

const HDFC_COLUMNS = defaultTemplates.find(({ id }) => id === 'hdfc-savings')?.columns ?? []

export const STATEMENT_TEMPLATES: SeedTemplate[] = [
  {
    id: 1,
    template: { name: 'HDFC savings account mine', bank: 'HDFC', columns: HDFC_COLUMNS, copyOf: 'hdfc-savings' },
  },
  {
    id: 2,
    template: {
      name: 'Union Bank savings',
      bank: 'Union Bank',
      columns: [
        { role: 'date', header: 'Txn Date', format: 'dd/MM/yyyy' },
        // Headings that no fixed word knows: the template builder marks them in a new file from here (#286)
        { role: 'narration', header: 'Payee' },
        { role: 'debit', header: 'Paid out' },
        { role: 'credit', header: 'Money in' },
      ],
    },
  },
]

/** The imports: HDFC's adds three rows, Union Bank's two. */
export const HDFC_IMPORT = 1
export const UNION_IMPORT = 2

export const statements: Seed = {
  name: 'statements',
  description:
    'Two templates of your own (one replaces built-in HDFC), two past imports, one SMS and one manual expense.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
      { id: 3, name: 'Transport', favorite: true, look: { icon: 'car', slot: 2 } },
      { id: 4, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
    ],
    merchants: [
      { id: 1, name: 'Sunrise Dairy', categoryId: 2 },
      { id: 2, name: 'Sample Grocer', categoryId: 2 },
      { id: 3, name: 'Metro Fuel', categoryId: 3 },
      { id: 4, name: 'Corner Cafe', categoryId: 1 },
    ],
    statements: [
      {
        id: HDFC_IMPORT,
        templateId: '1',
        templateName: 'HDFC savings account mine',
        bank: 'HDFC',
        account: '4321',
        fileName: 'HDFC-savings-Dec-2026.xlsx',
      },
      {
        id: UNION_IMPORT,
        templateId: '2',
        templateName: 'Union Bank savings',
        bank: 'Union Bank',
        account: '0088',
        fileName: 'Union-Bank-May-2026.xlsx',
      },
    ],
    templates: STATEMENT_TEMPLATES,
    transactions: [
      {
        id: 1,
        amount: 120,
        merchantId: 1,
        categoryId: 2,
        at: recent(1),
        source: 'statement',
        statementId: HDFC_IMPORT,
      },
      {
        id: 2,
        amount: 845,
        merchantId: 2,
        categoryId: 2,
        at: recent(2),
        source: 'statement',
        statementId: HDFC_IMPORT,
      },
      {
        id: 3,
        amount: 1500,
        merchantId: 3,
        categoryId: 3,
        at: recent(3),
        source: 'statement',
        statementId: HDFC_IMPORT,
      },
      {
        id: 4,
        amount: 640,
        merchantId: 2,
        categoryId: 2,
        at: lastMonth(10, '11:00'),
        source: 'statement',
        statementId: UNION_IMPORT,
      },
      {
        id: 5,
        amount: 2200,
        merchantId: 3,
        categoryId: 3,
        at: lastMonth(18, '09:30'),
        source: 'statement',
        statementId: UNION_IMPORT,
      },
      { id: 6, amount: 260, merchantId: 4, categoryId: 1, at: recent(4), source: 'sms', bank: 'HDFC', account: '4321' },
      { id: 7, amount: 90, merchantId: 4, categoryId: 1, at: recent(5), source: 'manual' },
    ],
  },
}
