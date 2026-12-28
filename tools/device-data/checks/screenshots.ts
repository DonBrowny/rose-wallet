// The payment screenshots on a phone (#219), after the flows of the dev screen rosewallet://dev/keep-screenshot:
//   pnpm test:screens screenshot-kept     then  pnpm device:data check screenshot-kept
//   pnpm test:screens screenshot-damaged  then  pnpm device:data check screenshots-gone
//   pnpm test:screens screenshot-gone     then  pnpm device:data check screenshots-gone
//   pnpm test:screens screenshot-in-expense  then  pnpm device:data check screenshots-gone
//   pnpm test:screens screenshot-reset    then  pnpm device:data check screenshots-gone
// And after an update from version 2.1.0, whose last migration is 0010:
//   pnpm device:data load standard --at 0010    then  pnpm device:data check screenshots-update
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, expectNone, type Check, type DeviceFiles } from '../check-runner'
import { seedData } from '../seed-types'
import { standard } from '../seeds/standard'

const FOLDER = 'no_backup/screenshots'
/** Every folder an image of a payment can be in. The cache has none of its own: it is searched for one. */
const FOLDERS = [FOLDER, 'no_backup/image-copies', 'no_backup/shared-images']

/** Words of the receipt that screenshot-kept.yaml keeps, rose-test-gpay-person.png. */
const WORDS = ['Meenakshi', 'Sundaram', 'Google', 'UPI', '1,375']

const STARTS_OF_IMAGES = {
  JPEG: Buffer.from([0xff, 0xd8, 0xff]),
  PNG: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  WebP: Buffer.from('RIFF'),
}

interface Row {
  transaction_id: number
  file: string
  width: number
  height: number
  crop: string
  marks: string
  reading: string
}

const rowsOf = (db: DatabaseSync) => db.prepare('SELECT * FROM screenshots').all() as unknown as Row[]
const inFolders = (files: DeviceFiles) =>
  Object.keys(files).filter((name) => FOLDERS.some((folder) => name.startsWith(`${folder}/`)))

/** "a.jpg: a JPEG" for each file that anyone could open as an image. */
function images(files: DeviceFiles): string[] {
  return Object.entries(files).flatMap(([name, bytes]) =>
    Object.entries(STARTS_OF_IMAGES).flatMap(([kind, start]) =>
      bytes.subarray(0, start.length).equals(start) ? [`${name}: a ${kind}`] : []
    )
  )
}

export const screenshotKept: Check = {
  name: 'screenshot-kept',
  description: 'After screenshot-kept: one encrypted file with its row, and no copy that can be opened.',
  setup: 'run screenshot-kept.yaml',
  files: [...FOLDERS, 'cache'],
  run: (db, files) => {
    const rows = rowsOf(db)
    const [row] = rows
    const bytes = files[`${FOLDER}/${row?.file}`]
    const { reading, marks } = row ?? {}
    return [
      expectEqual('one row, of the expense', [rows.length, row?.transaction_id], [1, 2]),
      expectEqual('its file, and no other', inFolders(files), [`${FOLDER}/${row?.file}`]),
      expectNone('the name says nothing', /^[0-9a-f]{32}$/.test(row?.file) ? [] : [row?.file]),
      expectEqual('at most 1080 px wide', [row?.width, row?.height], [1080, 2529]),
      expectNone('no file is an image, the cache included', images(files)),
      expectNone(
        'the file has none of the words, and the row neither',
        WORDS.filter((word) => bytes?.includes(word) || `${reading}${marks}`.includes(word))
      ),
      expectNone('the file has a size of a receipt', bytes?.length > 20_000 ? [] : [`${bytes?.length} bytes`]),
    ]
  },
}

export const screenshotsGone: Check = {
  name: 'screenshots-gone',
  description:
    'After screenshot-gone, -damaged, -reset or screenshot-in-expense: no screenshot, no copy of one and no row.',
  setup: 'run screenshot-gone.yaml, screenshot-damaged.yaml, screenshot-reset.yaml or screenshot-in-expense.yaml',
  files: [...FOLDERS, 'cache'],
  run: (db, files) => [
    expectEqual('no row', rowsOf(db), []),
    expectEqual('no file', inFolders(files), []),
    expectNone('no image in the cache', images(files)),
  ],
}

export const screenshotsUpdate: Check = {
  name: 'screenshots-update',
  description: 'After an update from 2.1.0: a table for screenshots, empty, and the expenses as they were.',
  setup: 'load standard --at 0010',
  run: (db) => {
    const expenses = db.prepare('SELECT id, amount, source FROM transactions ORDER BY id').all()
    const seeded = [...(seedData(standard, new Date()).transactions ?? [])].sort((a, b) => a.id - b.id)
    return [
      expectEqual('the table is there, and empty', rowsOf(db), []),
      expectEqual(
        'each expense as before',
        expenses,
        seeded.map(({ id, amount, source }) => ({ id, amount, source }))
      ),
    ]
  },
}
