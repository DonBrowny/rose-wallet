// Keeping and removing receipts when Android ends the app halfway: whatever is left, the next start leaves nothing of it,
// and never takes a receipt that is whole. As in screenshots-cut-short.spec.ts, it runs on the app's own Drizzle driver,
// and a step at which the app is ended never comes back.
import * as schema from '@/db/schema'
import { insertReceipt, LAST_TRANSACTION } from '@/services/database/receipts-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import type * as CleanUp from '@/services/receipts/clean-up-receipts'
import { finishReceiptFiles } from '@/services/receipts/receipt-files'
import { fetchReceipts, keepCheckedFile, removeReceipt } from '@/services/receipts/receipts'
import { discardStoredReceipt, storeReceipt } from '@/services/receipts/store-receipt'
import { expoFileSystem, phoneFiles, phonePath, resetPhone } from '@/test-utils/phone-files'
import { chosenPdf, takenPhoto, workWithPapers } from '@/test-utils/receipt-papers'
import { sealedFilesOnThisComputer } from '@/test-utils/sealed-files'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import { applyMigrations, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/rose-sealed-files')

let sqlite: DatabaseSync

/** The app's database. The connection does not enforce foreign keys, as the app's own after a start. */
const open = (driver = expoSqliteOn(sqlite)) => drizzle(driver as never, { schema }) as never as Db
type Db = Parameters<typeof insertReceipt>[0]

/** What never comes back, and a way to know that the app has got there. */
function ended() {
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  return { arrived, here: () => (arrive(), new Promise<never>(() => {})) }
}

/** The process is new: Android has emptied the folders of plain copies by the time JavaScript runs. */
async function nextStart() {
  jest.restoreAllMocks()
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  for (const folder of ['receipt-copies', 'image-copies']) {
    fs.rmSync(phonePath('no_backup', folder), { recursive: true, force: true })
  }
  await jest.isolateModulesAsync(async () => {
    await jest.requireActual<typeof CleanUp>('@/services/receipts/clean-up-receipts').cleanUpReceiptsAtStart(open())
  })
}

const rows = () => sqlite.prepare('SELECT transaction_id, position FROM receipts ORDER BY id').all()
const files = () => phoneFiles().filter((file) => file.startsWith('no_backup/receipts/'))

async function expectNothingLeft() {
  await nextStart()
  expect(phoneFiles()).toEqual([])
  expect(rows()).toEqual([])
  expect((await keepCheckedFile(open(), 1, takenPhoto())).status).toBe('kept')
}

beforeEach(() => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  sqlite = new DatabaseSync(':memory:')
  applyMigrations(sqlite, readMigrations())
  sqlite.exec('PRAGMA foreign_keys = OFF')
  const add = sqlite.prepare(
    `INSERT INTO transactions (id, amount, type, source, created_at, updated_at) VALUES (?, 90, 'debit', 'manual', 1, 1)`
  )
  for (const id of [1, 2]) add.run(id)
})

afterEach(() => {
  jest.restoreAllMocks()
  sqlite.close()
})

describe('keeping one', () => {
  it('ended with half of the file written', async () => {
    const { arrived, here } = ended()
    jest.spyOn(sealedFilesOnThisComputer, 'sealFile').mockImplementation(async (_, to) => {
      fs.mkdirSync(phonePath('no_backup', 'receipts'), { recursive: true })
      fs.writeFileSync(to.replace('file://', ''), 'half')
      return here()
    })
    void keepCheckedFile(open(), 1, takenPhoto())
    await arrived
    expect(files()).toHaveLength(1)
    await expectNothingLeft()
  })

  it('ended between the receipt and its small picture', async () => {
    const { arrived, here } = ended()
    const seal = sealedFilesOnThisComputer.sealFile
    let calls = 0
    jest
      .spyOn(sealedFilesOnThisComputer, 'sealFile')
      .mockImplementation((...asked) => (++calls === 2 ? here() : seal(...asked)))
    void keepCheckedFile(open(), 1, takenPhoto())
    await arrived
    expect(files()).toHaveLength(1)
    await expectNothingLeft()
  })

  it('ended with a PDF open', async () => {
    const { arrived, here } = ended()
    jest.mocked(drawPage).mockImplementation(here)
    void keepCheckedFile(open(), 1, chosenPdf())
    await arrived
    expect(phoneFiles()).toHaveLength(1)
    await expectNothingLeft()
  })

  it('ended with both files written, before their row', async () => {
    await storeReceipt(takenPhoto())
    expect(files()).toHaveLength(2)
    await expectNothingLeft()
  })

  it('ended right after its row: it is kept', async () => {
    const stored = await storeReceipt(takenPhoto())
    await insertReceipt(open(), 1, stored)
    await nextStart()
    expect(files()).toHaveLength(2)
    expect((await fetchReceipts(open(), 1))[0].image).not.toBeNull()
  })

  it('ended while a small picture was made again: the receipt is kept, and it is made the next time', async () => {
    await keepCheckedFile(open(), 1, takenPhoto())
    const [{ preview_file: preview }] = sqlite.prepare('SELECT preview_file FROM receipts').all()
    fs.rmSync(phonePath('no_backup', 'receipts', String(preview)))
    const { arrived, here } = ended()
    jest.spyOn(sealedFilesOnThisComputer, 'sealFile').mockImplementation(async (_, to) => {
      fs.writeFileSync(to.replace('file://', ''), 'half')
      return here()
    })
    void fetchReceipts(open(), 1)
    await arrived
    expect(files()).toHaveLength(2)

    await nextStart()
    expect(files()).toHaveLength(1)
    expect((await fetchReceipts(open(), 1))[0].image).not.toBeNull()
    expect(files()).toHaveLength(2)
  })
})

// As New expense will save one that has receipts already (#256): the expense and all of their rows, or none.
describe('with a new expense, in one transaction', () => {
  async function save(db: Db): Promise<(number | null)[]> {
    const stored = [await storeReceipt(takenPhoto()), await storeReceipt(chosenPdf()), await storeReceipt(takenPhoto())]
    try {
      const [, ...ids] = await db.transaction((tx) =>
        Promise.all([
          tx.insert(schema.transactions).values({ amount: 5, type: 'debit', source: 'manual' }).run(),
          ...stored.map((receipt) => insertReceipt(tx, LAST_TRANSACTION, receipt)),
        ])
      )
      for (const { file, previewFile } of stored) finishReceiptFiles([file, previewFile])
      return ids as (number | null)[]
    } catch (error) {
      stored.forEach(discardStoredReceipt)
      throw error
    }
  }

  it('gives it all of them, in their order', async () => {
    expect(await save(open())).toEqual([1, 2, 3])
    expect(rows()).toEqual([1, 2, 3].map((position) => expect.objectContaining({ transaction_id: 3, position })))
    expect((await fetchReceipts(open(), 3)).map(({ kind }) => kind)).toEqual(['photo', 'pdf', 'photo'])
  })

  it('makes no expense when the last write fails', async () => {
    const driver = expoSqliteOn(sqlite)
    let inserts = 0
    const failing = {
      ...driver,
      prepareSync: (query: string) => {
        if (query.startsWith('insert into "receipts"') && ++inserts === 3) throw new Error('killed')
        return driver.prepareSync(query)
      },
    }
    await expect(save(open(failing))).rejects.toThrow('killed')
    expect(sqlite.prepare('SELECT id FROM transactions').all()).toHaveLength(2)
    expect(rows()).toEqual([])
    expect(files()).toEqual([])
  })
})

describe('removing', () => {
  let first: number

  beforeEach(async () => {
    const result = await keepCheckedFile(open(), 1, takenPhoto())
    first = result.status === 'kept' ? result.receipt.id : 0
    await keepCheckedFile(open(), 2, takenPhoto())
  })

  /** What the first expense had is gone, and the second one still has its own. */
  async function expectOnlySecond() {
    expect(rows()).toEqual([expect.objectContaining({ transaction_id: 2 })])
    expect(files()).toHaveLength(2)
    expect((await fetchReceipts(open(), 2))[0].image).not.toBeNull()
  }

  it('ended after the row, before the files', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(expoFileSystem.File.prototype, 'delete').mockImplementation(() => {
      throw new Error('killed')
    })
    await removeReceipt(open(), first)
    expect(rows()).toHaveLength(1)
    expect(files()).toHaveLength(4)

    await nextStart()
    await expectOnlySecond()
  })

  it('ended after the expense was deleted for good', async () => {
    sqlite.exec('DELETE FROM transactions WHERE id = 1')
    expect(rows()).toHaveLength(2)
    await nextStart()
    await expectOnlySecond()
  })

  it('and the clean-up itself ended halfway', async () => {
    const [gone] = sqlite.prepare('SELECT file FROM receipts WHERE transaction_id = 1').all()
    fs.writeFileSync(phonePath('no_backup', 'receipts', 'left'), 'cut short')
    // The rows are done, and one of the files.
    sqlite.exec('DELETE FROM transactions WHERE id = 1; DELETE FROM receipts WHERE transaction_id = 1')
    fs.rmSync(phonePath('no_backup', 'receipts', String(gone.file)))
    expect(files()).toHaveLength(4)

    await nextStart()
    await expectOnlySecond()
    await nextStart()
    await expectOnlySecond()
  })
})
