import { statementTemplates, transactions } from '@/db/schema'
import { openPersistentSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { FIXTURE_TEMPLATE } from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { EXIT, type CliIo } from './commands'
import { runCrossSource, scopeOf } from './cross-source'
import { readSmsBackup } from './sms-backup'
import { draftPatternFile } from './sms-patterns'
import { selectSms } from './sms-rows'

// Synthetic statement and SMS only: made-up names, refs, accounts and amounts.
const STATEMENT: string[][] = [
  ['Account Number', ':', 'XXXXXXX4321'],
  [],
  ['Txn Date', 'Narration', 'Ref No', 'Debit', 'Credit', 'Balance'],
  [
    '02/03/2026',
    'UPI/DR/412345678901/SUNRISE DAIRY/EXMP/payee@okexmp/Payment',
    '412345678901',
    '120.00',
    '',
    '9880.00',
  ],
  ['05/03/2026', 'POS 1234XXXXXX5678 CAFE RIVERSIDE', '', '450.50', '', '9429.50'],
  ['07/03/2026', 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD', '', '', '50000.00', '59429.50'],
  ['11/03/2026', 'ATM WDL EXAMPLE ROAD', '', '2000.00', '', '57429.50'],
  ['12/03/2026', 'UPI/DR/412345678902/GREEN GROCERS/EXMP/shop@okexmp/Note', '412345678902', '1234.56', '', '56194.94'],
  ['03/03/2026', 'POS 1234XXXXXX5678 TEA STALL', '', '30.00', '', '56164.94'],
  // After the backup's last message: left out
  ['20/03/2026', 'UPI/DR/412345678903/LATE SHOP/EXMP/late@okexmp/Note', '412345678903', '10.00', '', '56184.94'],
]

function at(day: number, hour = 10): number {
  return new Date(2026, 2, day, hour).getTime()
}

// [sender, received, box, text]
const MESSAGES: [string, number, number, string][] = [
  // Row 1, same reference
  [
    'AD-EXMPBK-S',
    at(2),
    1,
    'Dear UPI user A/C X4321 debited by 120.0 on date 02Mar26 trf to SUNRISE DAIRY Refno 412345678901. -EXMP',
  ],
  // Row 2, no reference, same account and day: strong
  ['AD-EXMPBK-S', at(5), 1, 'Rs.450.50 spent on Example Card x4321 at CAFE RIVERSIDE on 2026-03-05.'],
  // Row 4, a day late and without an account (a bank sender, so kept): weak
  ['AD-SBIINB-S', at(12), 1, 'Rs.2000.00 withdrawn at ATM EXAMPLE ROAD on 11-03-26.'],
  // Row 5's amount, same day, from the shop itself: not a ledger row, so never a match
  ['AD-GRNGRO-S', at(12), 1, 'Thank you for shopping! Rs.1234.56 paid at GREEN GROCERS.'],
  // Row 5's amount, but another account: never matched, not counted
  ['AD-EXMPBK-S', at(12), 1, 'A/C X9999 debited by 1234.56 on date 12Mar26 trf to GREEN GROCERS. -EXMP'],
  // Row 3's amount five days late: a near miss
  ['AD-EXMPBK-S', at(12), 1, 'A/C X4321 credited by Rs.50000 on 12Mar26 by NEFT. -EXMP'],
  // The tea stall row's amount two days late: a possible duplicate, for the user to confirm
  ['AD-EXMPBK-S', at(5), 1, 'Rs.30.00 spent on Example Card x4321 at TEA STALL on 2026-03-05.'],
  // Only in SMS
  [
    'AD-EXMPBK-S',
    at(9),
    1,
    'Dear UPI user A/C X4321 debited by 75.0 on date 09Mar26 trf to CITY BOOKS Refno 412345678999. -EXMP',
  ],
  // Dropped: an OTP, a promotion, a sent message, and a message long before the statement
  ['AD-EXMPBK-S', at(3), 1, 'Your OTP is 123456. Do not share it.'],
  ['AD-EXMPOF-P', at(4), 1, 'Get Rs.500 cashback, credited on your first order!'],
  ['+910000000000', at(4), 2, 'Paid Rs.50 to you'],
  ['AD-EXMPBK-S', new Date(2026, 0, 2).getTime(), 1, 'A/C X4321 debited by 120.0 on date 02Jan26. -EXMP'],
]

function backupXml(): string {
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const elements = MESSAGES.map(
    ([address, date, box, body]) =>
      `  <sms protocol="0" address="${address}" date="${date}" type="${box}" body="${escape(body)}" read="1" />`
  )
  return `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>\n<smses count="${MESSAGES.length}">\n${elements.join('\n')}\n</smses>\n`
}

function tempFile(name: string, content: string): string {
  const file = path.join(os.tmpdir(), `cross-source-${process.pid}-${Math.random().toString(36).slice(2)}-${name}`)
  fs.writeFileSync(file, content)
  return file
}

function capture() {
  const lines: string[] = []
  return { io: { out: (line = '') => lines.push(line) } as CliIo, text: () => lines.join('\n') }
}

/** The value printed after a label in the report table. */
function valueOf(text: string, label: string): string | undefined {
  const line = text.split('\n').find((l) => l.trimStart().startsWith(label))
  return line?.slice(line.indexOf(label) + label.length).trim()
}

describe('cross-source command', () => {
  let dbFile: string
  let local: LocalSqliteDb
  const files: string[] = []

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openPersistentSqliteDb(dbFile)
    await local.db.insert(statementTemplates).values({
      name: FIXTURE_TEMPLATE.name,
      bank: FIXTURE_TEMPLATE.bank,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
    files.splice(0).forEach((file) => fs.rmSync(file, { force: true }))
  })

  async function run(detail = false, more: string[][][] = []) {
    const statement = tempFile('statement.csv', STATEMENT.map((row) => row.join(',')).join('\n'))
    const others = more.map((rows, i) => tempFile(`statement-${i}.csv`, rows.map((row) => row.join(',')).join('\n')))
    files.push(...others)
    const sms = tempFile('sms.xml', backupXml())
    // Review as a user would: approve the bank's patterns, reject the shop's own message
    const drafted = draftPatternFile(selectSms(readSmsBackup(backupXml())).messages)
    const patternsFile = tempFile(
      'patterns.json',
      JSON.stringify({
        ...drafted,
        patterns: drafted.patterns.map((pattern) => ({
          ...pattern,
          decision: pattern.senders.includes('AD-GRNGRO-S') ? 'reject' : 'approve',
        })),
      })
    )
    files.push(patternsFile)
    const detailFile = path.join(os.tmpdir(), `cross-source-${process.pid}-detail.tsv`)
    files.push(statement, sms, detailFile)
    const out = capture()
    const code = await runCrossSource(
      local.db,
      { smsFile: sms, patternsFile, statements: [statement, ...others], detailFile: detail ? detailFile : undefined },
      out.io
    )
    return { code, text: out.text(), detailFile }
  }

  it('reports how the statement and the SMS line up', async () => {
    const { code, text } = await run()

    expect(code).toBe(EXIT.ok)
    expect(text).toContain("Left out: 1 rows outside the SMS backup's dates (2026-01-02 .. 2026-03-12)")
    expect(text).toContain('12 messages; dropped 1 not in the inbox, 1 outside the statements')
    expect(text).toContain('1 from other senders, 0 repeated; 9 kept')
    expect(text).toContain(
      'read by approved patterns: 7 (6 debit, 1 credit); ignored (rejected pattern or not a transaction): 2'
    )
    expect(text).toContain('no approved pattern, left out: 0')
    expect(valueOf(text, 'matched with SMS by reference')).toBe('1')
    expect(valueOf(text, 'by days between the SMS and the statement date')).toBe('0d:1')
    expect(valueOf(text, 'matched with SMS by fallback, strong')).toBe('1')
    expect(valueOf(text, 'matched with SMS by fallback, weak')).toBe('1')
    expect(valueOf(text, 'weak: an account missing on one side')).toBe('1')
    expect(valueOf(text, 'possible match with SMS, 2-3 days apart (always a review question)')).toBe('1')
    expect(valueOf(text, 'statement only')).toBe('2')
    expect(valueOf(text, 'same account: matched / SMS only')).toBe('3/2')
    expect(valueOf(text, 'SMS only')).toBe('2')
    expect(valueOf(text, 'near misses (same amount and type, statement only x SMS only), by days apart')).toBe('5d:1')
  })

  it('does not count an SMS as SMS-only when a later statement links it', async () => {
    // Another account's statement, starting later, holds the payment the 75.0 SMS reports
    const other = [
      ['Account Number', ':', 'XXXXXXX8888'],
      [],
      ['Txn Date', 'Narration', 'Ref No', 'Debit', 'Credit', 'Balance'],
      ['03/03/2026', 'UPI/DR/412345678777/EXAMPLE CAFE/EXMP/cafe@okexmp/Note', '412345678777', '30.00', '', '970.00'],
      ['09/03/2026', 'UPI/DR/412345678999/CITY BOOKS/EXMP/books@okexmp/Note', '412345678999', '75.00', '', '895.00'],
    ]
    const { text } = await run(false, [other])

    // First block: the first statement. Its account covers the SMS, but the other statement linked it
    expect(valueOf(text, 'same account: matched / SMS only')).toBe('3/1')
    expect(valueOf(text, 'SMS only')).toBe('1')
  })

  it('prints counts only: no text, names, references, accounts or amounts', async () => {
    const { text } = await run()

    for (const secret of ['SUNRISE', 'RIVERSIDE', 'CITY BOOKS', '412345678901', '4321', '9999', '1234.56', '450.5']) {
      expect(text).not.toContain(secret)
    }
  })

  it('writes the rows behind the counts to the detail file only', async () => {
    const { detailFile } = await run(true)
    const lines = fs.readFileSync(detailFile, 'utf8').trim().split('\n')
    const sections = lines.slice(1).map((line) => line.split('\t').slice(0, 2).join(':'))

    expect(lines[0].split('\t')[0]).toBe('section')
    expect(sections.sort()).toEqual([
      'near-miss:5 days',
      'possible:2 days, review',
      'sms-only:same account',
      'statement-only:',
      'weak:review',
    ])
    expect(lines.join('\n')).toContain('CITY BOOKS')
  })

  it('writes both sources into the ledger', async () => {
    await run()
    const rows = await local.db.select({ source: transactions.source }).from(transactions)
    const count = (source: string) => rows.filter((row) => row.source === source).length

    expect(count('sms')).toBe(7)
    expect(count('statement')).toBe(2)
  })
})

describe('scopeOf', () => {
  const statement = { account: '4321', bank: 'SBI' }

  it('compares accounts when both are known', () => {
    expect(scopeOf({ account: '4321', bank: 'HDFC' }, statement)).toBe('same-account')
    expect(scopeOf({ account: '9999', bank: 'SBI' }, statement)).toBe('other')
  })

  it('compares banks when an account is missing', () => {
    expect(scopeOf({ account: null, bank: 'SBI' }, statement)).toBe('same-bank')
    expect(scopeOf({ account: null, bank: 'HDFC' }, statement)).toBe('other')
    expect(scopeOf({ account: '4321', bank: 'SBI' }, { account: null, bank: 'SBI' })).toBe('same-bank')
  })

  it('is unknown when neither can be compared', () => {
    expect(scopeOf({ account: null, bank: null }, statement)).toBe('unknown')
  })
})
