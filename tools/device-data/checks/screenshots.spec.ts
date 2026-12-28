import { DatabaseSync } from 'node:sqlite'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { standard } from '../seeds/standard'
import { screenshotKept, screenshotsGone, screenshotsUpdate } from './screenshots'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

const FILE = 'a'.repeat(32)
const PLACE = `no_backup/screenshots/${FILE}`
const ENCRYPTED = Buffer.alloc(100_000, 3)
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'screenshots-spec-'))
  buildDatabase(path.join(dir, 'app.db'), standard, { now: new Date(2026, 11, 21, 12) })
  db = new DatabaseSync(path.join(dir, 'app.db'))
})

afterEach(() => {
  db.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

const addRow = (reading = 'encrypted') =>
  db
    .prepare(
      `INSERT INTO screenshots (transaction_id, file, width, height, crop, marks, reading, app)
       VALUES (2, ?, 1080, 2529, '{}', '{}', ?, 'gpay')`
    )
    .run(FILE, reading)
const failures = (check: typeof screenshotKept, files: Record<string, Buffer>) =>
  runCheck(check, db, files).lines.filter((line) => line.startsWith('FAIL'))

it('passes on one encrypted file with its row', () => {
  addRow()
  expect(failures(screenshotKept, { [PLACE]: ENCRYPTED, 'cache/a.js': Buffer.from('x') })).toEqual([])
})

it('fails on an image, a word of the receipt, a copy and a missing file', () => {
  addRow('Meenakshi')
  const word = 'FAIL screenshot-kept: the file has none of the words, and the row neither'
  const image = 'FAIL screenshot-kept: no file is an image, the cache included'
  const other = 'FAIL screenshot-kept: its file, and no other'
  expect(failures(screenshotKept, { [PLACE]: ENCRYPTED })).toEqual([word])
  expect(failures(screenshotKept, { [PLACE]: ENCRYPTED, 'cache/image_cache/a': JPEG })).toContain(image)
  expect(failures(screenshotKept, { [PLACE]: ENCRYPTED, 'no_backup/image-copies/a.jpg': JPEG })).toContain(other)
  expect(failures(screenshotKept, {})).toContain(other)
})

it('screenshots-gone fails while a row, a file or an image in the cache is left', () => {
  expect(failures(screenshotsGone, { 'cache/a.js': Buffer.from('x') })).toEqual([])
  addRow()
  expect(failures(screenshotsGone, { [PLACE]: ENCRYPTED, 'cache/a': JPEG })).toEqual([
    'FAIL screenshots-gone: no row',
    'FAIL screenshots-gone: no file',
    'FAIL screenshots-gone: no image in the cache',
  ])
})

it('screenshots-update passes on the expenses of the seed, and fails when one has changed', () => {
  expect(failures(screenshotsUpdate, {})).toEqual([])
  db.exec('UPDATE transactions SET amount = 1 WHERE id = 3')
  expect(failures(screenshotsUpdate, {})).toEqual(['FAIL screenshots-update: each expense as before'])
})
