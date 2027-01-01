import { merchants, screenshots, statementImports, transactions } from '@/db/schema'
import {
  deleteTransaction,
  fetchExpenseById,
  restoreTransaction,
  takeBackSpends,
} from '@/services/database/transactions-repository'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { expoFileSystem, phoneFiles, phonePath, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import type { ReadImage } from '@/types/read-image'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { readPayment } from '@/utils/screenshot/read-payment'
import * as fs from 'fs'
import * as path from 'path'
import { eq } from 'drizzle-orm'
import type * as CleanUp from './clean-up-screenshots'
import { removeScreenshotsOfGone } from './clean-up-screenshots'
import { removeAllScreenshots } from './screenshot-folders'
import {
  fetchScreenshot,
  keepScreenshot,
  removeScreenshot,
  removeScreenshotOfDeleted,
  withStoredScreenshot,
  type NewKeptScreenshot,
} from './screenshots'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')

/** The words of a reading that is not encrypted. Not its digits: random hex has any four of them once in a while. */
const IN_PLAIN_TEXT = /merchant|amount|date/

// A made-up receipt: a JPEG by its first bytes, with words that would show in a file that is not encrypted.
const WORDS = 'To Meenakshi Sundaram, ₹1,375'
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(WORDS), Buffer.alloc(5000, 7)])
const AS_ADDRESS = `data:image/jpeg;base64,${JPEG.toString('base64')}`

const SHARED: NewKeptScreenshot = {
  image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
  crop: { x: 40, y: 200, width: 1000, height: 600 },
  marks: { merchant: { x: 300, y: 260, width: 480, height: 60 }, amount: { x: 380, y: 420, width: 320, height: 120 } },
  reading: { merchant: 'Meenakshi Sundaram', amount: 1375, date: new Date(2026, 10, 14, 16, 5) },
  app: 'gpay',
}

let dbFile: string
let local: LocalSqliteDb
let warn: jest.SpyInstance

beforeEach(async () => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(JPEG, { width: 1080, height: 2400 }))
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(merchants).values({ id: 1, name: 'Meenakshi Sundaram' })
  for (const id of [1, 2]) await local.db.insert(transactions).values(expense(id))
})

afterEach(() => {
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

const expense = (id: number) => ({
  id,
  amount: 1375,
  type: 'debit' as const,
  merchantId: 1,
  source: 'screenshot' as const,
  occurredAt: new Date(2026, 10, 14, 16, 5),
})
const keep = (id: number, screenshot = SHARED) => keepScreenshot(local.db, id, screenshot)
const rows = () => local.db.select().from(screenshots)
const pathOf = async (id: number) => {
  const row = (await rows()).find(({ transactionId }) => transactionId === id)
  return phonePath('no_backup', 'screenshots', row!.file)
}

/** The app starts again: its modules know nothing of before. The phone and the database are as they were. */
async function startAgain(times = 1) {
  await jest.isolateModulesAsync(async () => {
    const { cleanUpAtStart } = jest.requireActual<typeof CleanUp>('./clean-up-screenshots')
    for (let time = 0; time < times; time++) await cleanUpAtStart(local.db)
  })
}

describe('keepScreenshot', () => {
  it('stores the image encrypted, where no backup takes it, under a name that says nothing', async () => {
    expect(await keep(1)).toBe(true)

    // Nothing else: also the copy that the module made is gone.
    const [name, ...others] = phoneFiles()
    expect(others).toEqual([])
    expect(name).toMatch(/^no_backup\/screenshots\/[0-9a-f]{32}$/)
    const stored = fs.readFileSync(phonePath(name))
    expect(stored.subarray(0, 3).equals(JPEG.subarray(0, 3))).toBe(false)
    expect(stored.includes(WORDS)).toBe(false)
    expect(stored.includes('Meenakshi')).toBe(false)
    expect(shrinkImage).toHaveBeenCalledWith('file:///shared.png', { maxWidth: 1080 })
  })

  it('gives back the image and what was read in it', async () => {
    await keep(1)
    const { app: _app, ...read } = SHARED
    expect(await fetchScreenshot(local.db, 1)).toEqual({
      ...read,
      image: { uri: AS_ADDRESS, width: 1080, height: 2400 },
    })
    expect(await fetchScreenshot(local.db, 2)).toBeNull()
  })

  it('keeps what was read as it was, whatever the expense says later, and encrypted', async () => {
    await keep(1)
    await local.db.update(transactions).set({ amount: 20 })
    expect((await fetchScreenshot(local.db, 1))?.reading.amount).toBe(1375)
    const [row] = await rows()
    expect(row.reading).not.toMatch(IN_PLAIN_TEXT)
    expect(JSON.stringify(row)).not.toMatch(/Meenakshi/)
    expect(row.app).toBe('gpay')
  })

  it('takes what readPayment finds as it is, and stores no more of it than the screenshot needs', async () => {
    const file = path.join(__dirname, '../../../tools/read-image/readings/rose-test-gpay-person.json')
    const read: ReadImage = JSON.parse(fs.readFileSync(file, 'utf8'))
    const payment = readPayment(read, new Date(2026, 11, 28))!
    const size = { width: read.width, height: read.height }
    jest.mocked(shrinkImage).mockImplementation(shrinkTo(JPEG, size))

    expect(await keepScreenshot(local.db, 1, { image: { uri: 'file:///shared.png', ...size }, ...payment })).toBe(true)
    const { crop, marks, reading } = payment
    expect(await fetchScreenshot(local.db, 1)).toEqual({ image: { uri: AS_ADDRESS, ...size }, crop, marks, reading })
    const [row] = await rows()
    expect(row.app).toBe('gpay')
    expect(row.reading).not.toMatch(IN_PLAIN_TEXT)
    expect(JSON.stringify(row)).not.toMatch(/Meenakshi|Axis/)
  })

  it.each([
    ['no date that could be read', { merchant: 'A', amount: null, date: null }],
    ['only the status', { status: 'Failed' }],
    ['nothing', {}],
  ])('keeps a reading with %s', async (_, reading) => {
    await keep(1, { ...SHARED, reading, marks: {} })
    expect(await fetchScreenshot(local.db, 1)).toMatchObject({ reading, marks: {} })
    expect((await fetchScreenshot(local.db, 1))?.reading).toEqual(reading)
  })

  it('moves the crop and the marks to the smaller image', async () => {
    jest.mocked(shrinkImage).mockImplementation(shrinkTo(JPEG, { width: 1080, height: 2400 }))
    const status = { x: 0, y: 1600, width: 288, height: 40 }
    await keep(1, {
      ...SHARED,
      image: { uri: 'file:///large.png', width: 1440, height: 3200 },
      crop: { x: 0, y: 400, width: 1440, height: 1600 },
      marks: { amount: { x: 480, y: 800, width: 400, height: 160 }, status },
    })
    expect(await fetchScreenshot(local.db, 1)).toMatchObject({
      image: { width: 1080, height: 2400 },
      crop: { x: 0, y: 300, width: 1080, height: 1200 },
      marks: { amount: { x: 360, y: 600, width: 300, height: 120 }, status: { x: 0, y: 1200, width: 216, height: 30 } },
    })
  })

  it('leaves the screenshot an expense has, and no file of the second one', async () => {
    await keep(1)
    const before = phoneFiles()
    expect(await keep(1, { ...SHARED, app: 'bhim' })).toBe(false)
    expect(phoneFiles()).toEqual(before)
    expect(await rows()).toMatchObject([{ app: 'gpay' }])
  })

  it('says that a file is no image, and leaves nothing', async () => {
    jest.mocked(shrinkImage).mockRejectedValue(new ImageReadError('NOT_AN_IMAGE', 'no image'))
    await expect(keep(1)).rejects.toMatchObject({ code: 'NOT_AN_IMAGE' })
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('leaves nothing when the phone has no room for the whole file', async () => {
    jest.spyOn(expoFileSystem.File.prototype, 'write').mockImplementation(async function (this: { uri: string }) {
      fs.writeFileSync(this.uri.replace('file://', ''), 'half of i')
      throw new Error('ENOSPC')
    })
    await expect(keep(1)).rejects.toThrow('ENOSPC')
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })

  // As Expo's write() on a phone: it does not say how many bytes went out.
  it('leaves nothing when only a part was written, and nothing said so', async () => {
    jest.spyOn(expoFileSystem.File.prototype, 'write').mockImplementation(async function (
      this: { uri: string },
      content
    ) {
      fs.writeFileSync(this.uri.replace('file://', ''), content.slice(0, 1000))
    })
    await expect(keep(1)).rejects.toThrow(`Only 1000 of ${JPEG.length + 28} bytes`)
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('has written the whole file before its row is made, and deletes it when that fails', async () => {
    const save = jest.fn(async ({ file }: { file: string }) => {
      const stored = fs.statSync(phonePath('no_backup', 'screenshots', file))
      expect(stored.size).toBe(JPEG.length + 28)
      throw new Error('locked')
    })
    await expect(withStoredScreenshot(SHARED, save)).rejects.toThrow('locked')
    expect(save).toHaveBeenCalledTimes(1)
    expect(phoneFiles()).toEqual([])
  })
})

describe('a screenshot that cannot be read is no screenshot', () => {
  beforeEach(() => keep(1))

  async function expectNone() {
    expect(await fetchScreenshot(local.db, 1)).toBeNull()
    // The expense is not affected.
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 1375, source: 'screenshot' })
  }

  it('with another secret', async () => {
    setEncryptionSecret(generateSecret())
    await expectNone()
  })

  it('after one byte changed', async () => {
    const file = await pathOf(1)
    const bytes = fs.readFileSync(file)
    bytes[2000] ^= 1
    fs.writeFileSync(file, bytes)
    await expectNone()
  })

  it('when the file ends too early, or is empty', async () => {
    const file = await pathOf(1)
    fs.truncateSync(file, 3000)
    await expectNone()
    fs.truncateSync(file, 0)
    await expectNone()
  })

  it('when the file is gone', async () => {
    fs.rmSync(await pathOf(1))
    await expectNone()
  })
})

describe('a screenshot that cannot be read makes room for a new one', () => {
  beforeEach(() => keep(1))

  async function expectReplaced() {
    const [before] = await rows()
    expect(await keep(1, { ...SHARED, reading: { amount: 20 }, app: 'bhim' })).toBe(true)
    const after = await rows()
    expect(after).toMatchObject([{ transactionId: 1, app: 'bhim' }])
    expect(after[0].file).not.toBe(before.file)
    expect(phoneFiles()).toEqual([`no_backup/screenshots/${after[0].file}`])
    expect(await fetchScreenshot(local.db, 1)).toMatchObject({ image: { uri: AS_ADDRESS }, reading: { amount: 20 } })
  }

  it('after one byte changed', async () => {
    const bytes = fs.readFileSync(await pathOf(1))
    bytes[40] ^= 1
    fs.writeFileSync(await pathOf(1), bytes)
    await expectReplaced()
  })

  it('when its file is gone', async () => {
    fs.rmSync(await pathOf(1))
    await expectReplaced()
  })

  it('with another secret', async () => {
    setEncryptionSecret(generateSecret())
    await expectReplaced()
  })

  // As with too little memory for a moment.
  it('but not one that only could not be read this time', async () => {
    const bytes = jest.spyOn(expoFileSystem.File.prototype, 'bytes')
    const before = [await rows(), phoneFiles()]
    bytes.mockImplementation(async function (this: { uri: string }) {
      if (this.uri.includes('/screenshots/')) throw new Error('OutOfMemoryError')
      return new Uint8Array(fs.readFileSync(this.uri.replace('file://', '')))
    })
    expect(await fetchScreenshot(local.db, 1)).toBeNull()
    expect(await keep(1, { ...SHARED, app: 'bhim' })).toBe(false)
    bytes.mockRestore()

    expect([await rows(), phoneFiles()]).toEqual(before)
    expect((await fetchScreenshot(local.db, 1))?.image.uri).toBe(AS_ADDRESS)
  })

  it('and stays as it is when the new one cannot be stored', async () => {
    fs.truncateSync(await pathOf(1), 100)
    const before = [await rows(), phoneFiles()]
    jest.mocked(shrinkImage).mockRejectedValue(new ImageReadError('READ_FAILED', 'no'))
    await expect(keep(1)).rejects.toThrow()
    expect([await rows(), phoneFiles()]).toEqual(before)
  })
})

describe('when it goes', () => {
  beforeEach(async () => {
    await keep(1)
    await keep(2)
  })

  /** Only the second expense still has its screenshot. */
  async function expectFirstGone() {
    expect(phoneFiles()).toEqual([path.relative(phonePath(), await pathOf(2))])
    expect((await rows()).map(({ transactionId }) => transactionId)).toEqual([2])
    expect((await fetchScreenshot(local.db, 2))?.image.uri).toBe(AS_ADDRESS)
  }

  it('Remove takes the screenshot, and leaves the expense', async () => {
    await removeScreenshot(local.db, 1)
    await expectFirstGone()
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 1375 })
    // Again, or for an expense without one: nothing.
    await removeScreenshot(local.db, 1)
    await expectFirstGone()
    // And the expense can get another one.
    expect(await keep(1)).toBe(true)
  })

  it('a deleted expense keeps it while the delete can be undone', async () => {
    await deleteTransaction(local.db, 1)
    await removeScreenshotsOfGone(local.db)
    expect(phoneFiles()).toHaveLength(2)

    await restoreTransaction(local.db, 1)
    expect((await fetchScreenshot(local.db, 1))?.image.uri).toBe(AS_ADDRESS)
    // Asked for too late: the expense is back.
    await removeScreenshotOfDeleted(local.db, 1)
    expect(phoneFiles()).toHaveLength(2)
  })

  it('and loses it once it cannot', async () => {
    await deleteTransaction(local.db, 1)
    await removeScreenshotOfDeleted(local.db, 1)
    await expectFirstGone()
  })

  it('or at the next start', async () => {
    await deleteTransaction(local.db, 1)
    await startAgain()
    await expectFirstGone()
  })

  it('an expense deleted for good takes it along at once', async () => {
    await takeBackSpends(local.db, [1])
    await removeScreenshotsOfGone(local.db)
    await expectFirstGone()
  })

  it('and so does an import that is undone', async () => {
    await local.db.insert(statementImports).values({ id: 5, templateId: 'a', templateName: 'A', fileName: 'a.csv' })
    await local.db.update(transactions).set({ source: 'statement', sourceId: 5 })
    await local.db.update(transactions).set({ sourceId: 6 }).where(eq(transactions.id, 2))
    await undoStatementImport(local.db, 5)
    await removeScreenshotsOfGone(local.db)
    await expectFirstGone()
  })

  it('Reset leaves the kept ones when a copy cannot be deleted', () => {
    fs.mkdirSync(phonePath('no_backup', 'shared-images'))
    fs.writeFileSync(phonePath('no_backup', 'shared-images', 'one'), JPEG)
    const { delete: remove } = expoFileSystem.Directory.prototype
    jest.spyOn(expoFileSystem.Directory.prototype, 'delete').mockImplementation(function (this: { uri: string }) {
      if (this.uri.endsWith('shared-images')) throw new Error('busy')
      remove.call(this as never)
    })
    expect(() => removeAllScreenshots()).toThrow('busy')
    expect(phoneFiles().filter((file) => file.startsWith('no_backup/screenshots/'))).toHaveLength(2)
  })

  it('Reset takes every image: kept, copied and shared', async () => {
    fs.writeFileSync(phonePath('files', 'other'), 'stays')
    for (const folder of ['image-copies', 'shared-images']) {
      fs.mkdirSync(phonePath('no_backup', folder), { recursive: true })
      fs.writeFileSync(phonePath('no_backup', folder, 'one'), JPEG)
    }
    removeAllScreenshots()
    expect(phoneFiles()).toEqual(['files/other'])
    // With nothing there, and then a new one.
    removeAllScreenshots()
    await local.db.delete(screenshots)
    expect(await keep(1)).toBe(true)
  })
})

describe('at a start', () => {
  it('deletes a file without a row, and a row without a file', async () => {
    await keep(1)
    await keep(2)
    fs.rmSync(await pathOf(1))
    fs.writeFileSync(phonePath('no_backup', 'screenshots', 'left'), 'a save that was cut short')

    await startAgain()

    expect(phoneFiles()).toEqual([path.relative(phonePath(), await pathOf(2))])
    expect(await rows()).toMatchObject([{ transactionId: 2 }])
    // The expense is there without it, as after a restore from a backup.
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 1375 })
  })

  it('does nothing on a phone that never had one', async () => {
    await startAgain()
    expect(phoneFiles()).toEqual([])
    expect(warn).not.toHaveBeenCalled()
  })

  // The share sheet runs the start-up steps again, in the same process, while Rose may offer Undo.
  it('cleans up once for as long as the app runs', async () => {
    await keep(1)
    await jest.isolateModulesAsync(async () => {
      const { cleanUpAtStart } = jest.requireActual<typeof CleanUp>('./clean-up-screenshots')
      await cleanUpAtStart(local.db)
      await deleteTransaction(local.db, 1)
      await cleanUpAtStart(local.db)
    })
    expect(phoneFiles()).toHaveLength(1)
    await startAgain()
    expect(phoneFiles()).toEqual([])
  })

  it('goes on when it cannot clean up, and does it the next time', async () => {
    await keep(1)
    await deleteTransaction(local.db, 1)
    const refuse = jest.spyOn(expoFileSystem.File.prototype, 'delete').mockImplementation(() => {
      throw new Error('busy')
    })
    await startAgain()
    expect(phoneFiles()).toHaveLength(1)
    expect(warn).toHaveBeenCalled()

    refuse.mockRestore()
    await startAgain()
    expect(phoneFiles()).toEqual([])
  })
})

it('leaves a file alone that is getting its row right now', async () => {
  await withStoredScreenshot(SHARED, async (stored) => {
    await removeScreenshotsOfGone(local.db)
    expect(phoneFiles()).toEqual([`no_backup/screenshots/${stored.file}`])
    await local.db.insert(screenshots).values({ ...stored, transactionId: 1 })
    return true
  })
  await removeScreenshotsOfGone(local.db)
  expect((await fetchScreenshot(local.db, 1))?.image.uri).toBe(AS_ADDRESS)
})
