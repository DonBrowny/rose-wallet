import type { StatementImport } from '@/db/schema'
import type { StatementTemplateList, UserStatementTemplate } from '@/services/statement-import/statement-templates'
import { defaultTemplates } from '@/utils/statement/default-templates'

// Made-up templates and past imports for the stories of Statement templates and Past imports (#120). Every name,
// file and number is invented. Gallery-only: never import it from app code.

function userTemplate(rowId: number, name: string, bank: string, copyOf?: string): UserStatementTemplate {
  return { rowId, template: { id: String(rowId), name, bank, columns: [], copyOf } }
}

/** The built-in templates, each replaced by the user's copy of it among `user`, if any. */
export function templateList(user: UserStatementTemplate[]): StatementTemplateList {
  return {
    user,
    defaults: defaultTemplates.map((template) => ({
      template,
      replacedBy: user.find((entry) => entry.template.copyOf === template.id) ?? null,
    })),
  }
}

export const HDFC_COPY = userTemplate(1, 'HDFC savings account mine', 'HDFC', 'hdfc-savings')
export const UNION_TEMPLATE = userTemplate(2, 'Union Bank savings', 'Union Bank')

/** 49: a copy of a built-in template and a template of the user's own. */
export const TEMPLATES = templateList([HDFC_COPY, UNION_TEMPLATE])

/** Long names, for 360 dp wide. */
export const LONG_TEMPLATES = templateList([
  userTemplate(
    3,
    'State Bank of Sample Nagar joint savings account with sweep-in deposits',
    'State Bank of Sample Nagar',
    'sbi-savings'
  ),
  userTemplate(4, 'Cooperative Urban Bank current account statement (quarterly)', 'Sample Cooperative Urban Bank'),
])

function pastImport(
  id: number,
  templateName: string,
  account: string | null,
  fileName: string,
  period: [Date, Date] | null,
  inserted: number,
  duplicates: number,
  importedAt: Date
): StatementImport {
  return {
    id,
    templateId: String(id),
    templateName,
    bank: null,
    account,
    fileName,
    periodStart: period?.[0] ?? null,
    periodEnd: period?.[1] ?? null,
    rowCount: inserted + duplicates,
    insertedCount: inserted,
    duplicateCount: duplicates,
    importedAt,
  }
}

/** 52: three imports, the latest first. */
export const IMPORTS: StatementImport[] = [
  pastImport(
    3,
    'HDFC savings account mine',
    '4321',
    'HDFC-savings-Dec-2026.xlsx',
    [new Date(2026, 11, 1), new Date(2026, 11, 14)],
    30,
    11,
    new Date(2026, 11, 17)
  ),
  pastImport(
    2,
    'Union Bank savings',
    '0088',
    'Union-Bank-May-2026.xlsx',
    [new Date(2026, 4, 1), new Date(2026, 4, 31)],
    4,
    0,
    new Date(2026, 11, 14)
  ),
  pastImport(
    1,
    'Coop savings',
    '7710',
    'coop-statement.csv',
    [new Date(2026, 2, 2), new Date(2026, 2, 11)],
    4,
    1,
    new Date(2026, 11, 14)
  ),
]

/** An import that added one row, one with nothing new and no account, and long names, for 360 dp wide. */
export const ODD_IMPORTS: StatementImport[] = [
  pastImport(
    6,
    'State Bank of Sample Nagar joint savings account with sweep-in deposits',
    '98765',
    'State-Bank-of-Sample-Nagar-joint-savings-statement-01-Apr-2025-to-31-Mar-2026.xlsx',
    [new Date(2025, 3, 1), new Date(2026, 2, 31)],
    1284,
    12,
    new Date(2026, 11, 20)
  ),
  pastImport(
    5,
    'SBI savings account',
    null,
    'sbi.csv',
    [new Date(2026, 10, 3), new Date(2026, 10, 3)],
    1,
    0,
    new Date(2026, 11, 19)
  ),
  pastImport(4, 'ICICI credit card', '1005', 'icici-nov.xls', null, 0, 9, new Date(2026, 11, 18)),
]
