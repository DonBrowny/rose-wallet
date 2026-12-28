// What a shared payment leaves on a phone (#220), after
//   pnpm test:screens shared-added    then    pnpm device:data check shared-added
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
