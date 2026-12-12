// Synthetic statement sheets for specs. Every name, number and reference is made up.
// The repository is public: never paste rows from a real statement here.
import type { StatementCell } from '../types'

/** Savings account: text dates, separator rows, a summary block with numbers in the date column. */
export const hdfcSavingsRows: StatementCell[][] = [
  ['EXAMPLE BANK LTD'],
  ['Statement of account'],
  ['MR TEST USER', null, null, null, 'Account Branch :SAMPLE NAGAR'],
  [null, null, null, null, 'Account No :00000000004321   PRIME'],
  ['Statement From :01/04/24 To :30/04/24'],
  [],
  ['Date', 'Narration', 'Chq./Ref.No.', 'Value Dt', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'],
  ['********', '********', '********', '********', '********', '********', '********'],
  [
    '02/04/24',
    'UPI-ASHA STORES-ASHASTORES@OKEXAMPLE-EXMP0000001-400212345678-UPI',
    '0000400212345678',
    '02/04/24',
    250,
    null,
    9750,
  ],
  [
    '05/04/24',
    'NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-APRIL SALARY',
    'EXMPN24096000001',
    '05/04/24',
    null,
    50000,
    59750,
  ],
  [null, null, null, null, null, null, null],
  ['12/04/24', 'POS 4160XXXXXXXX1234 SAMPLE FUEL STN', '0000000000000000', '12/04/24', '1,500.00', null, 58250],
  ['********', '********', '********', '********', '********', '********', '********'],
  ['STATEMENT SUMMARY :-'],
  ['Opening Balance', 'Dr Count', 'Cr Count', 'Debits', 'Credits', 'Closing Bal'],
  [10000, 2, 1, 1750, 50000, 58250],
]

/**
 * Savings account: "Label  :  value" cells above the header, narrations wrapped at a fixed
 * width with one-space line padding (even mid-word), a merged date cell, a totals row,
 * a Date-object cell.
 */
export const sbiSavingsRows: StatementCell[][] = [
  ['Mr. Test User', 'State Bank Example Branch'],
  ['Account Status  :  OPEN', 'Account Number  :  00000099998888'],
  ['Account Open Date  :  01/01/2020', 'Branch Code  :  00001'],
  [],
  ['Date', 'Details', 'Ref No/Cheque No', 'Debit', 'Credit', 'Balance'],
  [
    '01/04/2024',
    'TO TRANSFER-UPI/DR/412345678901/ASHA ST\nORES/EXMP/ashastores@okexample/UPI',
    'TRANSFER TO 0000000',
    '1,250.00',
    null,
    '8,750.00',
  ],
  [
    null,
    ' WDL TFR   UPI/DR/412345678902/SUNRISE DA/UTIB/gpa\n y-12345/NO R   0000012345678 AT 00001 SAMPLE NAGAR',
    null,
    '180.00',
    null,
    '8,570.00',
  ],
  [null, null, null, '1,430.00', null, null],
  [new Date(2024, 3, 3), 'BY TRANSFER-NEFT*EXMP0000003*SAMPLE   REFUND', null, null, '499.00', '9,069.00'],
  ['', '', '', '', '', ''],
  ['**This is a computer generated statement and does not require a signature'],
]

/** Credit card: one amount column with "Dr."/"Cr." markers, extra columns, an Excel serial date. */
export const iciciCreditCardRows: StatementCell[][] = [
  ['Credit Card Statement'],
  ['Card Number', 'XXXX XXXX XXXX 9876'],
  [],
  ['Sr.No.', 'Transaction Date', 'Details', 'Amount (INR)', 'Reward Points'],
  [1, '15-03-2024', 'SAMPLE ONLINE STORE MUMBAI IN', '1,299.00 Dr.', 12],
  [2, '18-03-2024', 'PAYMENT RECEIVED - THANK YOU', '5,000.00 Cr.', 0],
  [3, 45374, 'SAMPLE STREAMING SVC', '649.00', 6],
  [4, '25-03-2024', 'REVERSAL SAMPLE ONLINE STORE', '-299.00', 0],
  [null, 'Total', null, '1,649.00'],
]
