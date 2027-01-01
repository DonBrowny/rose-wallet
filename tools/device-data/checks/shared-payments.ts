// What a shared payment leaves on a phone (#220), after
//   pnpm test:screens shared-added    then    pnpm device:data check shared-added
//   pnpm test:screens shared-leave-after-tap    then    pnpm device:data check shared-leave-after-tap
import { readPayment } from '@/utils/screenshot/read-payment'
import type { ReadImage } from '@/types/read-image'
import * as fs from 'fs'
import * as path from 'path'
import { expectEqual, type Check } from '../check-runner'

const FOLDERS = ['no_backup/screenshots', 'no_backup/image-copies', 'no_backup/shared-images']
const READING = path.join(__dirname, '../../read-image/readings/rose-test-gpay-person.json')

export const sharedAdded: Check = {
  name: 'shared-added',
  description: 'After shared-added: one expense from the screenshot, in its new category, and its image.',
  setup: 'run shared-added.yaml',
  files: FOLDERS,
  run: (db, files) => {
    const all = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => ({ ...row }))
    const [shot] = all('SELECT * FROM screenshots')
    const read = readPayment(JSON.parse(fs.readFileSync(READING, 'utf8')) as ReadImage, new Date())
    return [
      expectEqual(
        'one expense from it',
        all(
          "SELECT amount, type, merchant_id, category_id, bank, account, ref_number FROM transactions WHERE source = 'screenshot'"
        ),
        [
          {
            amount: 1375,
            type: 'debit',
            merchant_id: 1,
            category_id: 4,
            bank: 'Axis Bank',
            account: '4321',
            ref_number: '609218852764',
          },
        ]
      ),
      expectEqual('no other one', all('SELECT count(*) AS count FROM transactions'), [{ count: 7 }]),
      expectEqual(
        'no merchant, no name and nothing learned',
        [
          all('SELECT count(*) AS count FROM merchants'),
          all('SELECT count(*) AS count FROM merchant_aliases'),
          all('SELECT count(*) AS count FROM merchant_category_groups'),
        ],
        [[{ count: 4 }], [{ count: 0 }], [{ count: 0 }]]
      ),
      expectEqual('one screenshot, and no copy of the image', Object.keys(files), [`${FOLDERS[0]}/${shot?.file}`]),
      // The image is 1080 px wide, so it is stored as large as it was read.
      expectEqual(
        'the marks and the crop that were read',
        [JSON.parse(String(shot?.marks)), JSON.parse(String(shot?.crop))],
        [read?.marks, read?.crop]
      ),
    ]
  },
}

export const sharedLeftAfterTap: Check = {
  name: 'shared-leave-after-tap',
  description: 'After shared-leave-after-tap: each payment once, with its screenshot, and no copy of an image.',
  setup: 'run shared-leave-after-tap.yaml',
  files: FOLDERS,
  run: (db, files) => {
    const kept = db
      .prepare(
        `SELECT merchants.name, amount, source FROM transactions JOIN screenshots ON transaction_id = transactions.id
         LEFT JOIN merchants ON merchants.id = merchant_id ORDER BY merchants.name, amount`
      )
      .all()
      .map(({ name, amount, source }) => `${name} ${amount} ${source}`)
    const count = (sql: string) => Number(db.prepare(sql).get()?.count)
    return [
      expectEqual('the expenses with a screenshot', kept, [
        'Dog food 480 manual',
        'MURUGAN HARDWARE ELECTRICALS STORE 1248.5 screenshot',
        'Meenakshi Sundaram 480 screenshot',
        'Meenakshi Sundaram 1375 screenshot',
        'Raghunathan 315 screenshot',
      ]),
      expectEqual('no other expense', count('SELECT count(*) AS count FROM transactions'), 10),
      expectEqual(
        'an image for each, and no copy of one',
        Object.keys(files).map((file) => path.dirname(file)),
        Array.from({ length: kept.length }, () => FOLDERS[0])
      ),
    ]
  },
}
