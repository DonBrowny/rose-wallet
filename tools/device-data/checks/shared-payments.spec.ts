import { readPayment } from '@/utils/screenshot/read-payment'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { sharedPayments } from '../seeds/shared-payments'
import { sharedAdded } from './shared-payments'

const FILE = 'a'.repeat(32)
const FILES = { [`no_backup/screenshots/${FILE}`]: Buffer.from('encrypted') }

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-payments-spec-'))
  buildDatabase(path.join(dir, 'app.db'), sharedPayments, { now: new Date(2026, 11, 28, 12) })
  db = new DatabaseSync(path.join(dir, 'app.db'))
})

afterEach(() => {
  db.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

const failures = (files: Record<string, Buffer>) =>
  runCheck(sharedAdded, db, files).lines.filter((line) => line.startsWith('FAIL'))

it('passes on the expense with its screenshot, and fails on each thing that is not as it should be', () => {
  const file = path.join(__dirname, '../../read-image/readings/rose-test-gpay-person.json')
  const { crop, marks } = readPayment(JSON.parse(fs.readFileSync(file, 'utf8')), new Date())!
  db.exec(`
    INSERT INTO transactions (id, amount, type, merchant_id, category_id, bank, account, ref_number, source, occurred_at, created_at, updated_at)
    VALUES (7, 1375, 'debit', 1, 4, 'Axis Bank', '4321', '609218852764', 'screenshot', 1, 1, 1)`)
  db.prepare(
    `INSERT INTO screenshots (transaction_id, file, width, height, crop, marks, reading, app)
     VALUES (7, ?, 1080, 2529, ?, ?, 'encrypted', 'gpay')`
  ).run(FILE, JSON.stringify(crop), JSON.stringify(marks))
  expect(failures(FILES)).toEqual([])

  expect(failures({ ...FILES, 'no_backup/shared-images/left': Buffer.from('x') })).toHaveLength(1)
  db.exec(`UPDATE screenshots SET marks = '{}'; UPDATE transactions SET category_id = 2 WHERE id = 7`)
  db.exec(`INSERT INTO merchants (id, name) VALUES (9, 'Another')`)
  expect(failures(FILES)).toHaveLength(3)
})
