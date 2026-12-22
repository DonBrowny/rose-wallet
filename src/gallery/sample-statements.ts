import type { StatementCell } from '@/utils/statement/types'

// Made-up statements for the template builder's stories (#119). Every name, number and amount is invented.
// Gallery-only: never import it from app code.

/** 40 to 44 and 47: six columns under four lines of details. */
export const UNION_STATEMENT: StatementCell[][] = [
  ['Sample Union Bank'],
  ['Account statement'],
  ['Customer', 'TEST USER'],
  ['Period', '01-05-2026 to 31-05-2026'],
  [],
  ['Posting Date', 'Particulars', 'Reference', 'Dr Amount', 'Cr Amount', 'Running Balance'],
  ['02-05-2026', 'UPI/SAMPLE BAKERY/500000000001', '500000000001', '180.00', '', '9,820.00'],
  ['06-05-2026', 'NEFT SAMPLE EMPLOYER SALARY', '500000000002', '', '42,000.00', '51,820.00'],
  ['09-05-2026', 'POS SAMPLE BOOKSTORE', '500000000003', '640.00', '', '51,180.00'],
  ['14-05-2026', 'UPI/SAMPLE CAB CO/500000000004', '500000000004', '312.00', '', '50,868.00'],
]

/** 45: the same, with every day 12 or less, so the dates fit day first and month first. */
export const UNION_AMBIGUOUS_STATEMENT: StatementCell[][] = UNION_STATEMENT.map((row) =>
  row[0] === '14-05-2026' ? ['11-05-2026', ...row.slice(1)] : row
)

/** More rows than the header row step shows at first, so it offers to show more. */
export const UNION_LONG_STATEMENT: StatementCell[][] = [
  ...UNION_STATEMENT,
  ...Array.from({ length: 24 }, (_, i) => [
    `${String(15 + (i % 14)).padStart(2, '0')}-05-2026`,
    `UPI/SAMPLE SHOP ${i + 1}/5000000001${String(i).padStart(2, '0')}`,
    `5000000001${String(i).padStart(2, '0')}`,
    `${(i + 1) * 25}.00`,
    '',
    '',
  ]),
]

/** 46: one Amount column whose values end in Cr. or Dr. */
export const AMOUNT_STATEMENT: StatementCell[][] = [
  ['Sample Federal Bank'],
  ['Txn Date', 'Narration', 'Amount', 'Chq/Ref No', 'Balance'],
  ['02/05/2026', 'UPI-SAMPLE BAKERY', '180.00 Dr.', '500000000001', '9,820.00 Cr.'],
  ['06/05/2026', 'NEFT-SAMPLE EMPLOYER SALARY', '42,000.00 Cr.', '500000000002', '51,820.00 Cr.'],
  ['09/05/2026', 'POS-SAMPLE BOOKSTORE', '640.00 Dr.', '500000000003', '51,180.00 Cr.'],
  ['14/05/2026', 'UPI-SAMPLE CAB CO', '312.00 Dr.', '500000000004', '50,868.00 Cr.'],
]

/** Eight columns, which must fit 393 dp wide without the page scrolling sideways. */
export const EIGHT_COLUMN_STATEMENT: StatementCell[][] = [
  ['Sample Coastal Bank · Savings account statement'],
  ['Txn Date', 'Value Date', 'Description', 'Ref No./Cheque No.', 'Branch Code', 'Debit', 'Credit', 'Balance'],
  ['15/05/2026', '15/05/2026', 'UPI/SAMPLE GROCER/500000000011', '500000000011', '0042', '1,250.00', '', '48,750.00'],
  ['18/05/2026', '18/05/2026', 'NEFT SAMPLE EMPLOYER SALARY', '500000000012', '0042', '', '85,000.00', '1,33,750.00'],
  ['21/05/2026', '22/05/2026', 'ATM SAMPLE CASH WITHDRAWAL', '500000000013', '0108', '5,000.00', '', '1,28,750.00'],
  ['27/05/2026', '27/05/2026', 'POS SAMPLE PHARMACY', '500000000014', '0042', '432.50', '', '1,28,317.50'],
]

/** Long names and large amounts, for 360 dp wide. */
export const LONG_STATEMENT: StatementCell[][] = [
  ['State Bank of Sample Nagar · Joint savings account statement for the period'],
  [
    'Transaction posting date (as per books)',
    'Transaction remarks and narration as given by the bank',
    'Withdrawals in INR',
    'Deposits in INR',
  ],
  ['15-05-2026', 'IMPS-P2A-500000000001-SAMPLE MERCHANT PRIVATE LIMITED BANGALORE', '12,34,567.89', ''],
  ['18-05-2026', 'NEFT-SAMPLE EMPLOYER TECHNOLOGY SERVICES SALARY FOR MAY', '', '98,76,543.21'],
  ['21-05-2026', 'UPI-SUNRISE DAIRY AND MILK PRODUCTS PRIVATE LIMITED', '4,50,000.00', ''],
]
