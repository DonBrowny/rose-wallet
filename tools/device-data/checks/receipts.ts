// The receipts on a phone (#254), after the flows of the dev screen rosewallet://dev/keep-receipt:
//   pnpm test:screens receipt-kept     then  pnpm device:data check receipts-kept
//   pnpm test:screens receipt-damaged  then  pnpm device:data check receipts-gone
//   pnpm test:screens receipt-gone     then  pnpm device:data check receipts-gone
//   pnpm test:screens receipt-reset    then  pnpm device:data check receipts-gone
// And after an update from version 2.2.0, whose last migration is 0012:
//   pnpm device:data load standard --at 0012    then  pnpm device:data check receipts-update
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, expectNone, type Check, type DeviceFiles } from '../check-runner'
import { seedData } from '../seed-types'
import { standard } from '../seeds/standard'

const FOLDER = 'no_backup/receipts'
/** Every folder a receipt can be in as a plain file. */
const PLAIN_FOLDERS = ['no_backup/receipt-copies', 'no_backup/image-copies', 'cache/shared-receipts']

/** Words of the papers that receipt-kept.yaml keeps, in the PDF and in the name it was chosen by. */
const WORDS = ['Kaveri', 'Electronics', 'Invoice', 'rose-test', '%PDF', 'JFIF', 'Exif']

/** The name of the format: SealedFormat.kt. */
const SEALED = Buffer.from('RSF1')

interface Row {
  transaction_id: number
  position: number
  kind: string
  file: string
  preview_file: string
  page_count: number
  name: string | null
}

const rowsOf = (db: DatabaseSync) =>
  db.prepare('SELECT * FROM receipts ORDER BY transaction_id, position').all() as unknown as Row[]
const inFolders = (files: DeviceFiles, folders: string[]) =>
  Object.keys(files)
    .filter((name) => folders.some((folder) => name.startsWith(`${folder}/`)))
    .sort()

/** Whether the files and the rows agree, whatever they are, and nothing plain is left. */
function agreement(rows: Row[], files: DeviceFiles) {
  const kept = inFolders(files, [FOLDER])
  return [
    expectEqual('each row has its two files, and no file has none', kept, namesOf(rows)),
    expectNone(
      'each file is a sealed one',
      kept.filter((name) => !files[name].subarray(0, SEALED.length).equals(SEALED))
    ),
    expectNone('no plain file', inFolders(files, PLAIN_FOLDERS)),
  ]
}

const namesOf = (rows: Row[]) =>
  rows.flatMap(({ file, preview_file }) => [`${FOLDER}/${file}`, `${FOLDER}/${preview_file}`]).sort()

export const receiptsKept: Check = {
  name: 'receipts-kept',
  description: 'After receipt-kept: two receipts, four encrypted files, and no copy that can be opened.',
  setup: 'run receipt-kept.yaml',
  files: [FOLDER, ...PLAIN_FOLDERS],
  run: (db, files) => {
    const rows = rowsOf(db)
    const kept = inFolders(files, [FOLDER])
    return [
      expectEqual(
        'a photo and a PDF of two pages, of one expense, in their order',
        rows.map(({ transaction_id, kind, page_count }) => [transaction_id, kind, page_count]),
        [
          [2, 'photo', 1],
          [2, 'pdf', 2],
        ]
      ),
      ...agreement(rows, files),
      expectNone(
        'the names say nothing',
        kept.filter((name) => !/\/[0-9a-f]{32}$/.test(name))
      ),
      expectNone(
        'no file has any of the words, and no row either',
        WORDS.filter((word) => kept.some((name) => files[name].includes(word)) || JSON.stringify(rows).includes(word))
      ),
    ]
  },
}

export const receiptsGone: Check = {
  name: 'receipts-gone',
  description: 'After receipt-gone, -damaged or -reset: no receipt, no copy of one and no row.',
  setup: 'run receipt-gone.yaml, receipt-damaged.yaml or receipt-reset.yaml',
  files: [FOLDER, ...PLAIN_FOLDERS],
  run: (db, files) => [
    expectEqual('no row', rowsOf(db), []),
    expectEqual('no file', inFolders(files, [FOLDER]), []),
    expectNone('no plain file', inFolders(files, PLAIN_FOLDERS)),
  ],
}

export const receiptsUpdate: Check = {
  name: 'receipts-update',
  description: 'After an update from 2.2.0: a table for receipts, empty, and the expenses as they were.',
  setup: 'load standard --at 0012',
  run: (db) => {
    const seeded = [...(seedData(standard, new Date()).transactions ?? [])].sort((a, b) => a.id - b.id)
    return [
      expectEqual('the table is there, and empty', rowsOf(db), []),
      expectEqual(
        'each expense as before',
        db.prepare('SELECT id, amount, source FROM transactions ORDER BY id').all(),
        seeded.map(({ id, amount, source }) => ({ id, amount, source }))
      ),
    ]
  },
}
