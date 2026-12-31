import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck, type Check } from '../check-runner'
import { standard } from '../seeds/standard'
import { receiptsGone, receiptsKept, receiptsUpdate } from './receipts'

const NAMES = ['a', 'b', 'c', 'd'].map((letter) => letter.repeat(32))
const SEALED = Buffer.concat([Buffer.from('RSF1'), Buffer.alloc(2000, 3)])
const files = () => Object.fromEntries(NAMES.map((name) => [`no_backup/receipts/${name}`, SEALED]))

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'receipts-spec-'))
  buildDatabase(path.join(dir, 'app.db'), standard, { now: new Date(2026, 11, 21, 12) })
  db = new DatabaseSync(path.join(dir, 'app.db'))
})

afterEach(() => {
  db.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

function addRows(name = 'encrypted') {
  const add = db.prepare(
    `INSERT INTO receipts (transaction_id, position, kind, file, preview_file, width, height, page_count, name, added_at)
     VALUES (2, ?, ?, ?, ?, 3, 4, ?, ?, 1)`
  )
  add.run(1, 'photo', NAMES[0], NAMES[1], 1, null)
  add.run(2, 'pdf', NAMES[2], NAMES[3], 2, name)
}
const failures = (check: Check, kept: Record<string, Buffer>) =>
  runCheck(check, db, kept).lines.filter((line) => line.startsWith('FAIL'))

it('receipts-kept passes on a photo and a PDF with their files', () => {
  addRows()
  expect(failures(receiptsKept, files())).toEqual([])
})

it('receipts-kept fails on a plain file, a word of the receipt, a copy, and a file without a row', () => {
  addRows('Invoice Kaveri.pdf')
  const words = 'FAIL receipts-kept: no file has any of the words, and no row either'
  expect(failures(receiptsKept, files())).toEqual([words])
  const [first] = Object.keys(files())
  expect(failures(receiptsKept, { ...files(), [first]: Buffer.from('%PDF-1.4') })).toContain(
    'FAIL receipts-kept: each file is a sealed one'
  )
  expect(failures(receiptsKept, { ...files(), 'no_backup/receipt-copies/a': SEALED })).toContain(
    'FAIL receipts-kept: no plain file'
  )
  const agree = 'FAIL receipts-kept: each row has its two files, and no file has none'
  expect(failures(receiptsKept, { ...files(), [`no_backup/receipts/${'e'.repeat(32)}`]: SEALED })).toContain(agree)
  expect(failures(receiptsKept, {})).toContain(agree)
})

it('receipts-gone fails while a row, a file or a shared copy is left', () => {
  expect(failures(receiptsGone, {})).toEqual([])
  addRows()
  expect(failures(receiptsGone, { ...files(), 'cache/shared-receipts/Receipt.jpg': SEALED })).toEqual([
    'FAIL receipts-gone: no row',
    'FAIL receipts-gone: no file',
    'FAIL receipts-gone: no plain file',
  ])
})

it('receipts-update passes on the expenses of the seed, and fails when one has changed', () => {
  expect(failures(receiptsUpdate, {})).toEqual([])
  db.exec('UPDATE transactions SET amount = 1 WHERE id = 3')
  expect(failures(receiptsUpdate, {})).toEqual(['FAIL receipts-update: each expense as before'])
})
