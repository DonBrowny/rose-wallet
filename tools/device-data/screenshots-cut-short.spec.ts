// Keeping and removing a payment screenshot when Android ends the app halfway: whatever is left, the next start leaves
// nothing of it. It runs on the app's own Drizzle driver, whose transactions end at the first await. A step at which the
// app is ended never comes back, so nothing of the app runs after it, as in a process that is gone.
import * as schema from '@/db/schema'
import { insertScreenshot } from '@/services/database/screenshots-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import type * as CleanUp from '@/services/screenshots/clean-up-screenshots'
import {
  fetchScreenshot,
  keepScreenshot,
  removeScreenshot,
  withStoredScreenshot,
  type NewKeptScreenshot,
} from '@/services/screenshots/screenshots'
import { expoFileSystem, phoneFiles, phonePath, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import { applyMigrations, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')

const JPEG = Buffer.from('a made-up receipt')
const BOX = { x: 0, y: 0, width: 10, height: 10 }
const SHOT: NewKeptScreenshot = {
  image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
  crop: BOX,
  marks: { amount: BOX },
  reading: { amount: 90 },
  app: 'bhim',
}
const { File: PhoneFile } = expoFileSystem

let sqlite: DatabaseSync

/** The app's database. The connection does not enforce foreign keys, as the app's own after a start. */
const open = () => drizzle(expoSqliteOn(sqlite) as never, { schema })

/** What never comes back, and a way to know that the app has got there. */
function ended() {
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  return { arrived, here: () => (arrive(), new Promise<never>(() => {})) }
}

async function nextStart() {
  jest.restoreAllMocks()
  await jest.isolateModulesAsync(async () => {
    await jest
      .requireActual<typeof CleanUp>('@/services/screenshots/clean-up-screenshots')
      .cleanUpAtStart(open() as never)
  })
}

const rows = () => sqlite.prepare('SELECT transaction_id, file FROM screenshots').all()
const kept = () => phoneFiles().filter((file) => file.startsWith('no_backup/screenshots/'))

beforeEach(() => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(JPEG, { width: 1080, height: 2400 }))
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
    jest.spyOn(PhoneFile.prototype, 'write').mockImplementation(async function (this: { uri: string }) {
      fs.writeFileSync(this.uri.replace('file://', ''), 'half')
      return here()
    })
    void keepScreenshot(open() as never, 1, SHOT)
    await arrived
    expect(kept()).toHaveLength(1)

    await nextStart()
    expect(kept()).toEqual([])
    expect(rows()).toEqual([])
    expect(await keepScreenshot(open() as never, 1, SHOT)).toBe(true)
  })

  it('ended with the file written, before its row', async () => {
    const { arrived, here } = ended()
    void withStoredScreenshot(SHOT, here)
    await arrived
    expect(kept()).toHaveLength(1)

    await nextStart()
    expect(kept()).toEqual([])
    expect(rows()).toEqual([])
  })

  it('ended right after its row: it is kept', async () => {
    const { arrived, here } = ended()
    void withStoredScreenshot(SHOT, async (stored) => {
      await insertScreenshot(open() as never, 1, stored)
      return here()
    })
    await arrived

    await nextStart()
    expect(kept()).toHaveLength(1)
    expect((await fetchScreenshot(open() as never, 1))?.reading).toEqual({ amount: 90 })
  })

  it('in place of one that cannot be read, ended before the old file went', async () => {
    await keepScreenshot(open() as never, 1, SHOT)
    fs.writeFileSync(phonePath(kept()[0]), 'damaged')
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(PhoneFile.prototype, 'delete').mockImplementation(function (this: { uri: string }) {
      if (!this.uri.includes('image-copies')) throw new Error('killed')
    })
    await keepScreenshot(open() as never, 1, { ...SHOT, reading: { amount: 20 } })
    expect(kept()).toHaveLength(2)

    await nextStart()
    expect(kept()).toHaveLength(1)
    expect((await fetchScreenshot(open() as never, 1))?.reading).toEqual({ amount: 20 })
  })

  // As an expense that a screenshot brings is saved: both rows, or none.
  it('with its expense, in one transaction, also when the second write fails', async () => {
    const save = (app: ReturnType<typeof open>) =>
      withStoredScreenshot(SHOT, async (stored) => {
        const [, isKept] = await app.transaction((tx) =>
          Promise.all([
            tx.insert(schema.transactions).values({ amount: 5, type: 'debit', source: 'screenshot' }).run(),
            insertScreenshot(tx as never, sql`last_insert_rowid()`, stored),
          ])
        )
        return isKept
      })
    const driver = expoSqliteOn(sqlite)
    const failing = drizzle(
      {
        ...driver,
        prepareSync: (query: string) => {
          if (query.startsWith('insert into "screenshots"')) throw new Error('killed')
          return driver.prepareSync(query)
        },
      } as never,
      { schema }
    )
    await expect(save(failing)).rejects.toThrow('killed')
    expect(sqlite.prepare('SELECT id FROM transactions').all()).toHaveLength(2)
    expect(kept()).toEqual([])

    expect(await save(open())).toBe(true)
    expect(rows()).toEqual([expect.objectContaining({ transaction_id: 3 })])
  })
})

describe('removing one', () => {
  beforeEach(async () => {
    await keepScreenshot(open() as never, 1, SHOT)
    await keepScreenshot(open() as never, 2, SHOT)
  })

  /** What the first expense had is gone, and the second one still has its own. */
  async function expectOnlySecond() {
    expect(rows()).toEqual([expect.objectContaining({ transaction_id: 2 })])
    expect(kept()).toHaveLength(1)
    expect((await fetchScreenshot(open() as never, 2))?.reading).toEqual({ amount: 90 })
  }

  it('ended after its row, before its file', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(PhoneFile.prototype, 'delete').mockImplementation(() => {
      throw new Error('killed')
    })
    await removeScreenshot(open() as never, 1)
    expect(rows()).toHaveLength(1)
    expect(kept()).toHaveLength(2)

    await nextStart()
    await expectOnlySecond()
  })

  it('ended after its expense was deleted for good', async () => {
    sqlite.exec('DELETE FROM transactions WHERE id = 1')
    expect(rows()).toHaveLength(2)

    await nextStart()
    await expectOnlySecond()
  })

  it('and the clean-up itself ended halfway', async () => {
    fs.writeFileSync(phonePath('no_backup', 'screenshots', 'left'), 'cut short')
    sqlite.exec('DELETE FROM transactions WHERE id = 1')
    // Its rows are done, and none of its files.
    sqlite.exec('DELETE FROM screenshots WHERE transaction_id = 1')

    await nextStart()
    await expectOnlySecond()
    await nextStart()
    await expectOnlySecond()
  })
})
