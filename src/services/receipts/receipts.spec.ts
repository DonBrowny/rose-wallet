import { merchants, receipts, smsMessages, statementImports, transactions } from '@/db/schema'
import {
  countAllReceipts,
  countReceipts,
  countReceiptsByExpense,
  countReceiptsOfImport,
  fetchReceiptRow,
  insertReceipt,
  type StoredReceipt,
} from '@/services/database/receipts-repository'
import {
  deleteTransaction,
  fetchExpenseById,
  fetchExpensesWithReceipts,
  fetchIdsOfImport,
  restoreTransaction,
  takeBackSpends,
} from '@/services/database/transactions-repository'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { removeFilesOfDeleted, removeFilesOfGone } from '@/services/kept-files/kept-files'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { ingestTransactions } from '@/services/transaction-ingest/ingest-transactions'
import { saveSmsTransaction, undoSmsSave, type SmsSaveInput } from '@/services/transaction-ingest/save-sms-transaction'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { expoFileSystem, phoneFiles, phonePath, resetPhone } from '@/test-utils/phone-files'
import { chosenPdf, pdf, sizeOfAddress, takenPhoto, workWithPapers, WORDS } from '@/test-utils/receipt-papers'
import { HEAD_BYTES, PIECE_BYTES, PIECE_EXTRA, sealedFilesOnThisComputer } from '@/test-utils/sealed-files'
import type { CheckedFile } from '@/types/receipt-file'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { eq } from 'drizzle-orm'
import * as fs from 'fs'
import * as path from 'path'
import { checkFile } from './check-file'
import type * as CleanUp from './clean-up-receipts'
import { removeReceiptsOfGone } from './clean-up-receipts'
import { removeReceiptCopies } from './receipt-copies'
import { ReceiptFileError } from './receipt-file-error'
import { finishReceiptFiles, removeAllReceipts } from './receipt-files'
import {
  FILE_ARRIVES_WITHIN,
  fetchReceiptPhoto,
  fetchReceipts,
  keepCheckedFile,
  keepReceipts,
  openReceiptPdf,
  removeReceipt,
  takeInFile,
} from './receipts'
import { makeShareCopy, removeShareCopies } from './share-copy'
import { discardStoredReceipt, sealCopy, storeReceipt } from './store-receipt'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/rose-sealed-files')
jest.mock('./check-file', () => ({ checkFile: jest.fn() }))

let dbFile: string
let local: LocalSqliteDb
let warn: jest.SpyInstance

beforeEach(async () => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(merchants).values({ id: 1, name: 'Kaveri Electronics' })
  for (const id of [1, 2]) await local.db.insert(transactions).values(expense(id))
})

afterEach(() => {
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

const expense = (id: number) => ({
  id,
  amount: 5539,
  type: 'debit' as const,
  merchantId: 1,
  source: 'manual' as const,
  occurredAt: new Date(2026, 11, 12, 16, 5),
})
const rows = () => local.db.select().from(receipts).orderBy(receipts.transactionId, receipts.position)
const place = (name: string) => phonePath('no_backup', 'receipts', name)
const kept = () => phoneFiles().filter((file) => file.startsWith('no_backup/receipts/'))
const plain = () => phoneFiles().filter((file) => !file.startsWith('no_backup/receipts/'))

/** Keeps one, and gives its id. */
async function keep(expenseId: number, checked: CheckedFile = takenPhoto(), name?: string): Promise<number> {
  const result = await keepCheckedFile(local.db, expenseId, checked, name)
  if (result.status !== 'kept') throw new Error(result.reason)
  return result.receipt.id
}

/** The app starts again: its modules know nothing of before. The phone and the database are as they were. */
async function startAgain(times = 1) {
  await jest.isolateModulesAsync(async () => {
    const { cleanUpReceiptsAtStart } = jest.requireActual<typeof CleanUp>('./clean-up-receipts')
    for (let time = 0; time < times; time++) await cleanUpReceiptsAtStart(local.db)
  })
}

describe('keeping a photo', () => {
  it('stores it encrypted with a small picture, where no backup takes them, under names that say nothing', async () => {
    await keep(1)

    // Nothing else: the plain photo and the smaller copies are gone.
    expect(plain()).toEqual([])
    expect(kept()).toHaveLength(2)
    for (const file of kept()) {
      expect(file).toMatch(/^no_backup\/receipts\/[0-9a-f]{32}$/)
      const stored = fs.readFileSync(phonePath(file))
      expect(stored.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))).toBe(false)
      expect(stored.includes(WORDS)).toBe(false)
      expect(stored.includes('Kaveri')).toBe(false)
    }
  })

  it('gives it back, smaller than it was taken, and its small picture', async () => {
    const id = await keep(1)
    const [row] = await rows()
    expect(row).toMatchObject({ transactionId: 1, position: 1, kind: 'photo', width: 1732, height: 2309, pageCount: 1 })

    const photo = await fetchReceiptPhoto(local.db, id)
    expect(photo).toMatchObject({ width: 1732, height: 2309 })
    expect(sizeOfAddress(photo.uri)).toEqual({ width: 1732, height: 2309 })
    const [receipt] = await fetchReceipts(local.db, 1)
    expect(receipt).toMatchObject({ id, kind: 'photo', addedAt: expect.any(Date) })
    expect(sizeOfAddress(receipt.image?.uri)).toEqual({ width: 240, height: 320 })
    // Read in memory only.
    expect(plain()).toEqual([])
  })

  // [taken, kept, small picture]
  it.each([
    ['a photo of 200 megapixels', [12240, 16320], [1732, 2309], [240, 320]],
    ['one that is small already', [600, 800], [600, 800], [240, 320]],
    ['a screenshot', [1080, 2400], [1080, 2400], [240, 533]],
    ['a long bill', [1080, 6000], [737, 4096], [240, 1334]],
    ['one that 4096 would make too narrow to read', [1080, 12000], [600, 6667], [240, 2667]],
    ['an endless one', [1080, 40000], [221, 8192], [221, 8192]],
    ['a wide one, whose small picture is as high as others are wide', [3000, 1000], [3000, 1000], [720, 240]],
    ['a very wide one', [12000, 1080], [6667, 600], [960, 86]],
  ])('keeps %s as large as it needs', async (_, [width, height], whole, small) => {
    const id = await keep(1, takenPhoto(width, height))
    const photo = await fetchReceiptPhoto(local.db, id)
    expect([photo.width, photo.height]).toEqual(whole)
    const [{ image }] = await fetchReceipts(local.db, 1)
    const { width: across, height: down } = sizeOfAddress(image?.uri)
    expect([across, down]).toEqual(small)
    expect(plain()).toEqual([])
  })

  // Android 7 and 8 rounded a long side to a few pixels beside the limit.
  it('sees that a copy is too narrow when its longer side is not exactly at the limit', async () => {
    for (const height of [4100, 4093]) {
      jest.mocked(shrinkImage).mockImplementationOnce(async () => {
        const { path } = await shrinkImage(takenPhoto(369, height).uri, {})
        return { path, width: 369, height }
      })
      const id = await keep(1, takenPhoto(1080, 12000))
      expect(await fetchReceiptPhoto(local.db, id)).toMatchObject({ width: 600, height: 6667 })
      expect(shrinkImage).toHaveBeenCalledWith(expect.any(String), { maxPixels: 4_000_000, maxSide: 8192 })
      jest.mocked(shrinkImage).mockClear()
    }
  })

  it('says that it can’t be read, and leaves nothing', async () => {
    jest.mocked(shrinkImage).mockRejectedValue(new ImageReadError('READ_FAILED', 'The file ends too early'))
    expect(await keepCheckedFile(local.db, 1, takenPhoto())).toEqual({ status: 'refused', reason: 'unreadable' })
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })
})

describe('keeping a PDF', () => {
  it('stores it as it is, with its pages, its name encrypted and its first page as the small picture', async () => {
    const bytes = pdf(3)
    const id = await keep(1, chosenPdf(bytes), 'Invoice Kaveri 1187.pdf')

    expect(plain()).toEqual([])
    const [row] = await rows()
    expect(row).toMatchObject({ kind: 'pdf', width: 595, height: 842, pageCount: 3 })
    expect(JSON.stringify(row)).not.toContain('Kaveri')
    for (const file of kept()) expect(fs.readFileSync(phonePath(file)).includes('Kaveri')).toBe(false)
    expect(drawPage).toHaveBeenCalledWith(expect.any(String), 0, 240)
    const [{ image, kind }] = await fetchReceipts(local.db, 1)
    expect(kind).toBe('pdf')
    expect(sizeOfAddress(image?.uri)).toEqual({ width: 240, height: 340 })

    // Byte for byte.
    const { uri } = await makeShareCopy(local.db, id)
    expect(fs.readFileSync(uri.replace('file://', '')).equals(bytes)).toBe(true)
  })

  it('of several pieces comes back byte for byte', async () => {
    const bytes = pdf(1, 2 * PIECE_BYTES)
    const id = await keep(1, chosenPdf(bytes))
    expect(fs.statSync(place((await rows())[0].file)).size).toBe(HEAD_BYTES + 3 * PIECE_EXTRA + bytes.length)
    const { uri } = await makeShareCopy(local.db, id)
    expect(fs.readFileSync(uri.replace('file://', '')).equals(bytes)).toBe(true)
  })

  it('is a plain file only while it is open', async () => {
    const id = await keep(1, chosenPdf(pdf(2)))
    const opened = await openReceiptPdf(local.db, id)
    expect(opened.pages).toHaveLength(2)
    expect(plain()).toEqual([expect.stringMatching(/^no_backup\/receipt-copies\/[0-9a-f]{32}$/)])
    await closePdf(opened.id)
    expect(plain()).toEqual([])
  })

  it.each([
    ['needs a password', Buffer.from('%PDF password %%EOF'), 'locked'],
    ['is damaged', Buffer.from('%PDF-1.4 1 pages'), 'unreadable'],
    ['has no bytes', Buffer.alloc(0), 'unreadable'],
  ])('that %s is refused, and leaves nothing', async (_, bytes, reason) => {
    expect(await keepCheckedFile(local.db, 1, chosenPdf(bytes))).toEqual({ status: 'refused', reason })
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('that says it could not be closed is kept all the same, and its plain file is gone', async () => {
    jest.mocked(closePdf).mockRejectedValue(new Error('EIO'))
    await keep(1, chosenPdf())
    expect(plain()).toEqual([])
    expect(await fetchReceipts(local.db, 1)).toHaveLength(1)
  })
})

describe('a phone that is full', () => {
  const full = async (_from: unknown, to: string) => {
    fs.rmSync(to.replace('file://', ''), { force: true })
    throw Object.assign(new Error('NotWrittenException'), { code: 'NO_SPACE' })
  }

  it.each([
    ['the receipt', 'sealFile', 1],
    ['the small picture, with the receipt written', 'sealFile', 2],
  ] as const)('has no room for %s: nothing is left', async (_, method, call) => {
    const seal = sealedFilesOnThisComputer[method]
    let calls = 0
    jest
      .spyOn(sealedFilesOnThisComputer, method)
      .mockImplementation((from, to, key) => (++calls === call ? full(from, to) : seal(from, to, key)))
    expect(await keepCheckedFile(local.db, 1, takenPhoto())).toEqual({ status: 'refused', reason: 'phone-full' })
    expect(calls).toBe(call)
    expect(phoneFiles()).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('has no room for the smaller copy', async () => {
    jest.mocked(shrinkImage).mockRejectedValue(new ImageReadError('NO_SPACE', 'The copy was not written'))
    expect(await keepCheckedFile(local.db, 1, takenPhoto())).toEqual({ status: 'refused', reason: 'phone-full' })
    expect(phoneFiles()).toEqual([])
  })

  it('has no room for the plain copy of a PDF: it says so, and the receipt stays', async () => {
    const id = await keep(1, chosenPdf())
    jest.spyOn(sealedFilesOnThisComputer, 'openToFile').mockImplementation(full)
    await expect(openReceiptPdf(local.db, id)).rejects.toMatchObject({ code: 'NO_SPACE' })
    await expect(makeShareCopy(local.db, id)).rejects.toMatchObject({ code: 'NO_SPACE' })
    expect(kept()).toHaveLength(2)
    expect(plain()).toEqual([])
  })
})

describe('five at most', () => {
  it('the sixth changes nothing', async () => {
    for (let count = 0; count < 5; count++) await keep(1)
    const before = [await rows(), phoneFiles()]
    jest.mocked(shrinkImage).mockClear()
    expect(await keepCheckedFile(local.db, 1, takenPhoto())).toEqual({ status: 'refused', reason: 'no-room' })
    // Not even begun.
    expect(shrinkImage).not.toHaveBeenCalled()
    expect([await rows(), phoneFiles()]).toEqual(before)
    // Another expense has room of its own.
    await keep(2)
  })

  it('two at the same moment with room for one: one of them is kept', async () => {
    for (let count = 0; count < 4; count++) await keep(1)
    const results = await Promise.all([1, 2].map(() => keepCheckedFile(local.db, 1, takenPhoto())))

    expect(results.map(({ status }) => status).sort()).toEqual(['kept', 'refused'])
    expect(results).toContainEqual({ status: 'refused', reason: 'no-room' })
    expect(await rows()).toHaveLength(5)
    expect(kept()).toHaveLength(10)
    expect(plain()).toEqual([])
  })

  it('are in the order in which they were added, also after one was removed', async () => {
    const [one, two, three] = [await keep(1), await keep(1, chosenPdf()), await keep(1)]
    const ids = async () => (await fetchReceipts(local.db, 1)).map(({ id }) => id)
    expect(await ids()).toEqual([one, two, three])

    await removeReceipt(local.db, two)
    expect(await ids()).toEqual([one, three])
    const four = await keep(1)
    expect(await ids()).toEqual([one, three, four])
    await removeReceipt(local.db, four)
    expect(await ids()).toEqual([one, three])
  })
})

describe('keepReceipts', () => {
  const FILES = ['good', 'large', 'text', 'gone', 'full', 'own', 'locked', 'last'].map((uri) => ({ uri }))
  const REFUSED = {
    large: 'TOO_LARGE',
    text: 'NOT_IMAGE_OR_PDF',
    gone: 'UNREADABLE',
    full: 'NO_SPACE',
    own: 'FORBIDDEN_ADDRESS',
  } as const

  beforeEach(() => {
    jest.mocked(checkFile).mockImplementation(async ({ uri }) => {
      const code = REFUSED[uri as keyof typeof REFUSED]
      if (code) throw new ReceiptFileError(code, uri)
      return uri === 'locked' ? chosenPdf(Buffer.from('%PDF password %%EOF')) : takenPhoto()
    })
  })

  it('keeps the good ones of several, and says of each other one why not', async () => {
    const told: [string, number][] = []
    const results = await keepReceipts(local.db, 1, FILES, {
      onResult: ({ status }, index) => told.push([status, index]),
      maxBytes: 1000,
    })

    expect(results.map((result) => (result.status === 'kept' ? 'kept' : result.reason))).toEqual([
      'kept',
      'too-large',
      'unsupported',
      'unreadable',
      'phone-full',
      'unreadable',
      'locked',
      'kept',
    ])
    expect(told.map(([, index]) => index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(checkFile).toHaveBeenCalledWith({ uri: 'good' }, 1000)
    expect(await fetchReceipts(local.db, 1)).toHaveLength(2)
    expect(plain()).toEqual([])
  })

  it('looks at one after another', async () => {
    const steps: string[] = []
    jest.mocked(checkFile).mockImplementation(async ({ uri }) => {
      steps.push(`look at ${uri}`)
      return takenPhoto()
    })
    await keepReceipts(local.db, 1, [{ uri: 'a' }, { uri: 'b' }], {
      onResult: (_, index) => steps.push(`done ${index}`),
    })
    expect(steps).toEqual(['look at a', 'done 0', 'look at b', 'done 1'])
  })

  it('refuses a file that never arrives, and deletes one that comes after that', async () => {
    let arrive = (_: CheckedFile) => {}
    jest.mocked(checkFile).mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)))
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] })
    const result = keepReceipts(local.db, 1, [{ uri: 'content://cloud/1', name: 'a.jpg' }])
    await jest.advanceTimersByTimeAsync(FILE_ARRIVES_WITHIN - 1)
    expect(jest.getTimerCount()).toBe(1)
    await jest.advanceTimersByTimeAsync(1)
    jest.useRealTimers()
    expect(await result).toEqual([{ status: 'refused', reason: 'unreadable' }])

    arrive(takenPhoto())
    await new Promise(setImmediate)
    expect(phoneFiles()).toEqual([])
  })

  it('has a result also for what nobody foresaw', async () => {
    jest.mocked(checkFile).mockRejectedValueOnce(new TypeError('a bug'))
    const results = await keepReceipts(local.db, 1, [{ uri: 'a' }, { uri: 'good' }])
    expect(results.map(({ status }) => status)).toEqual(['refused', 'kept'])
    expect(warn).toHaveBeenCalled()
  })
})

describe('a receipt that can’t be read', () => {
  const damages: [string, (file: string) => void][] = [
    ['with another secret', () => setEncryptionSecret(generateSecret())],
    [
      'after one byte changed',
      (file) => {
        const bytes = fs.readFileSync(file)
        bytes[bytes.length >> 1] ^= 1
        fs.writeFileSync(file, bytes)
      },
    ],
    ['when it ends too early', (file) => fs.truncateSync(file, fs.statSync(file).size - 1)],
    ['when it has no bytes', (file) => fs.truncateSync(file, 0)],
    ['when it is gone', (file) => fs.rmSync(file)],
    [
      'with a piece missing',
      (file) => {
        const bytes = fs.readFileSync(file)
        const piece = PIECE_BYTES + PIECE_EXTRA
        fs.writeFileSync(
          file,
          Buffer.concat([bytes.subarray(0, HEAD_BYTES + piece), bytes.subarray(HEAD_BYTES + 2 * piece)])
        )
      },
    ],
    [
      'with two pieces swapped',
      (file) => {
        const bytes = fs.readFileSync(file)
        const piece = PIECE_BYTES + PIECE_EXTRA
        const at = (index: number) => bytes.subarray(HEAD_BYTES + index * piece, HEAD_BYTES + (index + 1) * piece)
        fs.writeFileSync(file, Buffer.concat([bytes.subarray(0, HEAD_BYTES), at(1), at(0), at(2)]))
      },
    ],
  ]

  it.each(damages)('%s is LOST, and leaves no plain part of it', async (_, damage) => {
    const id = await keep(1, chosenPdf(pdf(2, 2 * PIECE_BYTES)))
    damage(place((await rows())[0].file))
    await expect(openReceiptPdf(local.db, id)).rejects.toMatchObject({ name: 'ReceiptReadError', code: 'LOST' })
    await expect(makeShareCopy(local.db, id)).rejects.toMatchObject({ code: 'LOST' })
    expect(plain()).toEqual([])
    // The expense is not affected.
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 5539 })
  })

  it('only this time says so, and is read the next time', async () => {
    const id = await keep(1)
    const open = jest.spyOn(sealedFilesOnThisComputer, 'openInMemory').mockRejectedValue(new Error('OutOfMemoryError'))
    await expect(fetchReceiptPhoto(local.db, id)).rejects.toMatchObject({ code: 'FAILED' })
    // Its place is there, without a picture.
    const files = phoneFiles()
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ id, image: null }])
    expect(phoneFiles()).toEqual(files)

    open.mockRestore()
    expect((await fetchReceipts(local.db, 1))[0].image).not.toBeNull()
    expect((await fetchReceiptPhoto(local.db, id)).uri).toMatch(/^data:image\/jpeg;base64,/)
  })

  it('stays with its expense, also at the next start: a secret can’t be told from a passing failure for sure', async () => {
    await keep(1)
    const secret = generateSecret()
    setEncryptionSecret(secret)
    const before = [await rows(), phoneFiles()]
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ image: null }])
    await startAgain()
    expect([await rows(), phoneFiles()]).toEqual(before)
  })

  it('is no receipt at all, or one of the other kind', async () => {
    const [photo, paper] = [await keep(1), await keep(1, chosenPdf())]
    await expect(fetchReceiptPhoto(local.db, 99)).rejects.toMatchObject({ code: 'LOST' })
    await expect(openReceiptPdf(local.db, photo)).rejects.toMatchObject({ code: 'FAILED' })
    await expect(fetchReceiptPhoto(local.db, paper)).rejects.toMatchObject({ code: 'FAILED' })
    expect(plain()).toEqual([])
  })
})

describe('a small picture that can’t be read while its receipt can', () => {
  it.each([
    ['a photo', () => takenPhoto()],
    ['a PDF', () => chosenPdf()],
  ])('is made again from %s', async (_, paper) => {
    const id = await keep(1, paper())
    const [before] = await rows()
    const [{ image }] = await fetchReceipts(local.db, 1)
    fs.truncateSync(place(before.previewFile), 40)

    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ id, image }])
    const [after] = await rows()
    expect(after).toEqual({ ...before, previewFile: expect.not.stringMatching(before.previewFile) })
    expect(kept().sort()).toEqual([after.file, after.previewFile].map((name) => `no_backup/receipts/${name}`).sort())
    expect(plain()).toEqual([])
  })

  it('by two screens at once, and one of the two is kept', async () => {
    await keep(1)
    fs.rmSync(place((await rows())[0].previewFile))
    const both = await Promise.all([fetchReceipts(local.db, 1), fetchReceipts(local.db, 1)])
    for (const [{ image }] of both) expect(image).not.toBeNull()
    const [row] = await rows()
    expect(kept().sort()).toEqual([row.file, row.previewFile].map((name) => `no_backup/receipts/${name}`).sort())
  })

  it('is left out when the phone has no room for a new one, and the receipt stays', async () => {
    await keep(1)
    const [row] = await rows()
    fs.rmSync(place(row.previewFile))
    jest.mocked(shrinkImage).mockRejectedValue(new ImageReadError('NO_SPACE', 'full'))
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ image: null }])
    expect(await rows()).toEqual([row])
    expect(phoneFiles()).toEqual([`no_backup/receipts/${row.file}`])
  })
})

describe('when they go', () => {
  beforeEach(async () => {
    await keep(1)
    await keep(1, chosenPdf())
    await keep(2)
  })

  /** Only the second expense still has its receipt, and it can be read. */
  async function expectFirstGone() {
    const left = await rows()
    expect(left.map(({ transactionId }) => transactionId)).toEqual([2])
    expect(phoneFiles().sort()).toEqual(
      [left[0].file, left[0].previewFile].map((name) => `no_backup/receipts/${name}`).sort()
    )
    expect((await fetchReceiptPhoto(local.db, left[0].id)).uri).toContain('data:')
  }

  it('Remove takes one with both of its files, and leaves the expense and the others', async () => {
    const [first, second] = await fetchReceipts(local.db, 1)
    await removeReceipt(local.db, first.id)
    expect((await fetchReceipts(local.db, 1)).map(({ id }) => id)).toEqual([second.id])
    expect(kept()).toHaveLength(4)
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 5539 })
    // Again: nothing.
    await removeReceipt(local.db, first.id)
    expect(kept()).toHaveLength(4)
    await removeReceipt(local.db, second.id)
    await expectFirstGone()
  })

  it('a deleted expense keeps them while the delete can be undone', async () => {
    await deleteTransaction(local.db, 1)
    await removeFilesOfGone(local.db)
    expect(kept()).toHaveLength(6)

    await restoreTransaction(local.db, 1)
    expect(await fetchReceipts(local.db, 1)).toHaveLength(2)
    // Asked for too late: the expense is back.
    await removeFilesOfDeleted(local.db, 1)
    expect(kept()).toHaveLength(6)
  })

  it('and loses them once it cannot', async () => {
    await deleteTransaction(local.db, 1)
    await removeFilesOfDeleted(local.db, 1)
    await expectFirstGone()
  })

  it('or at the next start, and bringing it back after that brings none', async () => {
    await deleteTransaction(local.db, 1)
    await startAgain()
    await expectFirstGone()
    await restoreTransaction(local.db, 1)
    expect(await fetchReceipts(local.db, 1)).toEqual([])
  })

  it('an expense deleted for good takes them along at once', async () => {
    await takeBackSpends(local.db, [1])
    await removeFilesOfGone(local.db)
    await expectFirstGone()
  })

  it('and so does an import that is undone', async () => {
    await local.db.insert(statementImports).values({ id: 5, templateId: 'a', templateName: 'A', fileName: 'a.csv' })
    await local.db.update(transactions).set({ source: 'statement', sourceId: 5 })
    await local.db.update(transactions).set({ sourceId: 6 }).where(eq(transactions.id, 2))
    await undoStatementImport(local.db, 5)
    await removeFilesOfGone(local.db)
    await expectFirstGone()
  })

  it('one that is stored while its expense is deleted goes with the others', async () => {
    const storing = keepCheckedFile(local.db, 1, takenPhoto())
    await deleteTransaction(local.db, 1)
    // It can still be brought back, so it is kept.
    expect((await storing).status).toBe('kept')
    await removeFilesOfDeleted(local.db, 1)
    await expectFirstGone()
  })

  it('one that is stored while its expense goes for good is not kept', async () => {
    const paper = takenPhoto()
    const shrink = jest.mocked(shrinkImage).getMockImplementation()!
    jest.mocked(shrinkImage).mockImplementationOnce(async (...asked) => {
      await takeBackSpends(local.db, [1])
      await removeFilesOfGone(local.db)
      return shrink(...asked)
    })
    expect(await keepCheckedFile(local.db, 1, paper)).toEqual({ status: 'refused', reason: 'expense-gone' })
    await expectFirstGone()
  })

  it('Reset takes every receipt and every plain copy', async () => {
    const [, { id }] = await fetchReceipts(local.db, 1)
    await makeShareCopy(local.db, id)
    await openReceiptPdf(local.db, id)
    fs.writeFileSync(phonePath('files', 'other'), 'stays')
    expect(plain()).toHaveLength(3)

    const reset = () => {
      removeShareCopies()
      removeReceiptCopies()
      removeAllReceipts()
    }
    reset()
    expect(phoneFiles()).toEqual(['files/other'])
    // With nothing there, and then a new one.
    reset()
    await local.db.delete(receipts)
    await keep(1)
  })
})

describe('at a start', () => {
  it('deletes files without a row, and rows without a file with what is left of them', async () => {
    await keep(1)
    await keep(2)
    const [first, second] = await rows()
    fs.rmSync(place(first.file))
    fs.writeFileSync(place('left'), 'a save that was cut short')

    await startAgain()

    expect(await rows()).toEqual([second])
    expect(kept().sort()).toEqual([second.file, second.previewFile].map((name) => `no_backup/receipts/${name}`).sort())
    expect(await fetchExpenseById(local.db, 1)).toMatchObject({ amount: 5539 })
  })

  it('takes the rows away after a restore on a new phone, without a word', async () => {
    await keep(1)
    await keep(2, chosenPdf())
    fs.rmSync(phonePath('no_backup', 'receipts'), { recursive: true })
    await startAgain()
    expect(await rows()).toEqual([])
    expect(warn).not.toHaveBeenCalled()
  })

  it('leaves a receipt whose small picture is gone', async () => {
    await keep(1)
    const [row] = await rows()
    fs.rmSync(place(row.previewFile))
    await startAgain()
    expect(await rows()).toEqual([row])
    expect(kept()).toEqual([`no_backup/receipts/${row.file}`])
  })

  // Expo gives an empty list when Android can't list a folder.
  it('deletes nothing when the folder can’t be listed this once', async () => {
    await keep(1)
    const before = [await rows(), phoneFiles()]
    const list = jest.spyOn(expoFileSystem.Directory.prototype, 'list').mockReturnValue([])
    await startAgain()
    list.mockRestore()
    expect([await rows(), phoneFiles()]).toEqual(before)
  })

  it('deletes nothing when the rows can’t be read this once', async () => {
    await keep(1)
    const before = [await rows(), phoneFiles()]
    const select = jest.spyOn(local.db, 'select').mockImplementation(() => {
      throw new Error('SQLITE_BUSY')
    })
    await startAgain()
    select.mockRestore()
    expect(warn).toHaveBeenCalled()
    expect([await rows(), phoneFiles()]).toEqual(before)
  })

  it('goes on when a file can’t be deleted, and does it the next time', async () => {
    await keep(1)
    await deleteTransaction(local.db, 1)
    const refuse = jest.spyOn(expoFileSystem.File.prototype, 'delete').mockImplementation(() => {
      throw new Error('busy')
    })
    await startAgain()
    expect(kept()).toHaveLength(2)
    refuse.mockRestore()
    await startAgain()
    expect(phoneFiles()).toEqual([])
  })

  it('deletes the copy that was shared last', async () => {
    const id = await keep(1)
    await makeShareCopy(local.db, id)
    await startAgain()
    expect(plain()).toEqual([])
    expect(kept()).toHaveLength(2)
  })

  // The share sheet runs the start-up steps again, in the same process, while Rose may offer Undo.
  it('cleans up once for as long as the app runs', async () => {
    await keep(1)
    await jest.isolateModulesAsync(async () => {
      const { cleanUpReceiptsAtStart } = jest.requireActual<typeof CleanUp>('./clean-up-receipts')
      await cleanUpReceiptsAtStart(local.db)
      await deleteTransaction(local.db, 1)
      await cleanUpReceiptsAtStart(local.db)
    })
    expect(kept()).toHaveLength(2)
    await startAgain()
    expect(phoneFiles()).toEqual([])
  })
})

describe('two expenses that become one: the receipts stay with the one that stays', () => {
  const PAYMENT = { amount: 5539, merchantName: 'Kaveri Electronics', occurredAt: new Date(2026, 11, 12, 16, 5) }

  it('a row of a statement joins it', async () => {
    await local.db.delete(transactions).where(eq(transactions.id, 2))
    const id = await keep(1)
    const { rows: joined } = await ingestTransactions(
      local.db,
      { source: 'statement', sourceId: 7, rows: [{ ...PAYMENT, type: 'debit', narration: 'UPI/KAVERI' }] },
      { encryptNarration: (narration) => narration }
    )
    expect(joined).toMatchObject([{ kind: 'duplicate', existingId: 1 }])
    await removeFilesOfGone(local.db)
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ id, image: { width: 1732 } }])
  })

  it('a message joins it, and takes itself back again', async () => {
    await local.db.delete(transactions).where(eq(transactions.id, 2))
    await local.db.insert(smsMessages).values({ id: 1, sender: 'a', body: 'b', dateTime: PAYMENT.occurredAt })
    const id = await keep(1)
    const input: SmsSaveInput = {
      ...PAYMENT,
      smsId: 1,
      sender: 'AD-HDFCBK-S',
      body: 'Rs.5539 spent at Kaveri Electronics',
      type: 'debit',
      categoryName: 'Shopping',
      isCategoryPicked: false,
    }
    const asked = await saveSmsTransaction(local.db, input)
    const saved =
      asked.status === 'ask' ? await saveSmsTransaction(local.db, input, { match: asked.match, isSame: true }) : asked
    expect(saved).toMatchObject({ kind: 'linked', transactionId: 1 })
    await removeFilesOfGone(local.db)
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ id }])

    if (saved.status === 'saved') await undoSmsSave(local.db, saved.undo)
    await removeFilesOfGone(local.db)
    expect(await fetchReceipts(local.db, 1)).toMatchObject([{ id, image: { width: 1732 } }])
  })
})

// For an expense that is not saved yet (#256).
describe('a stored receipt that has no row yet', () => {
  it('is left alone for as long as the app runs, and goes at the next start', async () => {
    const stored = await storeReceipt(takenPhoto())
    await removeFilesOfGone(local.db)
    expect(kept()).toHaveLength(2)

    expect(await insertReceipt(local.db, 1, stored)).toEqual(expect.any(Number))
    finishReceiptFiles([stored.file, stored.previewFile])
    expect(await fetchReceipts(local.db, 1)).toHaveLength(1)

    await storeReceipt(takenPhoto())
    expect(kept()).toHaveLength(4)
    await startAgain()
    expect(kept()).toHaveLength(2)
    expect(await fetchReceipts(local.db, 1)).toHaveLength(1)
  })

  it('can be thrown away', async () => {
    discardStoredReceipt(await storeReceipt(takenPhoto()))
    expect(phoneFiles()).toEqual([])
  })

  it('has its name encrypted', async () => {
    const stored: StoredReceipt = await storeReceipt(chosenPdf(), 'Kaveri.pdf')
    expect(stored.name).not.toContain('Kaveri')
    expect((await storeReceipt(takenPhoto(), 'Kaveri.jpg')).name).toBeNull()
  })

  it('gets its row right while the clean-up looks: its files stay', async () => {
    const stored = await storeReceipt(takenPhoto())
    const cleaning = removeReceiptsOfGone(local.db)
    await insertReceipt(local.db, 1, stored)
    finishReceiptFiles([stored.file, stored.previewFile])
    await cleaning
    expect((await fetchReceipts(local.db, 1))[0].image).not.toBeNull()
  })
})

describe('a file that waits for its expense to be saved', () => {
  const come = (checked: CheckedFile, name?: string, isWanted?: () => boolean) => {
    jest.mocked(checkFile).mockResolvedValue(checked)
    return takeInFile({ uri: 'content://a', name }, { isWanted })
  }
  const bytesOf = ({ uri }: CheckedFile) => fs.readFileSync(uri.replace('file://', ''))

  it.each([
    ['a photo', () => takenPhoto(3000, 4000), { width: 240, height: 320 }],
    ['a wide photo, with more of it', () => takenPhoto(4000, 1000), { width: 960, height: 240 }],
    ['a PDF, by its first page', () => chosenPdf(), { width: 240, height: 340 }],
  ])('%s: is a plain copy with a small picture, and nothing is encrypted', async (_, make, size) => {
    const checked = make()
    const before = bytesOf(checked)
    const taken = await come(checked, 'Kaveri.pdf')
    expect(taken).toMatchObject({ status: 'taken', checked, name: 'Kaveri.pdf', image: size })
    if (taken.status === 'taken') expect(sizeOfAddress(taken.image.uri)).toEqual(size)
    // The one file there is, as it came, and under the name it had.
    expect(phoneFiles()).toHaveLength(1)
    expect(bytesOf(checked)).toEqual(before)

    // Encrypted at Save, as often as that is tried.
    for (const stored of [await sealCopy(checked), await sealCopy(checked)]) discardStoredReceipt(stored)
    expect(bytesOf(checked)).toEqual(before)
    expect(phoneFiles()).toHaveLength(1)
  })

  it.each([
    ['needs a password', () => chosenPdf(Buffer.from('%PDF password %%EOF')), 'locked'],
    ['is cut short', () => chosenPdf(pdf().subarray(0, 900)), 'unreadable'],
    ['is half a photo', () => ({ ...chosenPdf(), kind: 'photo' as const }), 'unreadable'],
  ])('is refused at once when it %s, and is gone', async (_, make, reason) => {
    expect(await come(make())).toEqual({ status: 'refused', reason })
    expect(phoneFiles()).toEqual([])
  })

  it('is gone when its form has gone meanwhile', async () => {
    const checked = takenPhoto()
    let asked = 0
    expect(await come(checked, undefined, () => ++asked === 1)).toEqual({ status: 'refused', reason: 'expense-gone' })
    expect(phoneFiles()).toEqual([])
  })

  it('that was reset away while its PDF was open leaves nothing', async () => {
    const checked = chosenPdf()
    jest.mocked(drawPage).mockImplementationOnce(async () => {
      removeReceiptCopies()
      return { width: 240, height: 340, jpeg: new Uint8Array(3) }
    })
    expect((await come(checked)).status).toBe('taken')
    expect(phoneFiles()).toEqual([])
  })
})

describe('a copy for sharing', () => {
  it('has a name that suits it, and is the only one', async () => {
    const [photo, invoice, noName] = [
      await keep(1),
      await keep(1, chosenPdf(), 'Invoice 1187.pdf'),
      await keep(1, chosenPdf()),
    ]
    expect(await makeShareCopy(local.db, photo)).toMatchObject({
      name: 'Receipt Kaveri Electronics 12 Dec 2026.jpg',
      mimeType: 'image/jpeg',
    })
    expect(plain()).toEqual([
      expect.stringMatching(/^cache\/shared-receipts\/[0-9a-f]{16}\/Receipt Kaveri Electronics 12 Dec 2026\.jpg$/),
    ])

    expect(await makeShareCopy(local.db, invoice)).toMatchObject({
      name: 'Invoice 1187.pdf',
      mimeType: 'application/pdf',
    })
    expect(plain()).toEqual([expect.stringMatching(/\/Invoice 1187\.pdf$/)])
    expect((await makeShareCopy(local.db, noName)).name).toBe('Receipt Kaveri Electronics 12 Dec 2026.pdf')
    expect(plain()).toHaveLength(1)
  })

  it('is not deleted by another one that is made at the same moment, and both go with the next', async () => {
    const [photo, paper] = [await keep(1), await keep(1, chosenPdf(), 'Invoice 1187.pdf')]
    const copies = await Promise.all([photo, paper, paper].map((id) => makeShareCopy(local.db, id)))
    for (const { uri } of copies) expect(fs.existsSync(uri.replace('file://', ''))).toBe(true)
    expect(new Set(copies.map(({ uri }) => uri)).size).toBe(3)

    const { uri } = await makeShareCopy(local.db, photo)
    expect(plain()).toEqual([path.relative(phonePath(), uri.replace('file://', ''))])
    await startAgain()
    expect(plain()).toEqual([])
  })

  it('that fails takes no other along', async () => {
    const id = await keep(1)
    jest.spyOn(sealedFilesOnThisComputer, 'openToFile').mockImplementationOnce(async () => {
      throw new Error('OutOfMemoryError')
    })
    const [failed, made] = await Promise.allSettled([makeShareCopy(local.db, id), makeShareCopy(local.db, id)])
    expect([failed.status, made.status]).toEqual(['rejected', 'fulfilled'])
    expect(plain()).toHaveLength(1)
  })

  it('has another name when its own can’t be read', async () => {
    const id = await keep(1, chosenPdf(), 'Invoice 1187.pdf')
    await local.db.update(receipts).set({ name: 'damaged' })
    expect((await makeShareCopy(local.db, id)).name).toBe('Receipt Kaveri Electronics 12 Dec 2026.pdf')
  })
})

describe('how many there are', () => {
  beforeEach(async () => {
    await local.db.insert(transactions).values([
      { ...expense(3), occurredAt: new Date(2024, 0, 5) },
      { ...expense(4), occurredAt: new Date(2026, 11, 20) },
    ])
    for (const id of [1, 1, 3, 4]) await keep(id)
  })

  it('of one expense, of several, and in all', async () => {
    expect(await countReceipts(local.db, [1])).toBe(2)
    expect(await countReceipts(local.db, [2])).toBe(0)
    expect(await countReceipts(local.db, [1, 2, 3])).toBe(3)
    expect(await countReceipts(local.db, [])).toBe(0)
    // More than a query can have values.
    expect(await countReceipts(local.db, [1, ...Array.from({ length: 40_000 }, (_, id) => id + 1000)])).toBe(2)
    expect(await countAllReceipts(local.db)).toBe(4)
  })

  it('of each expense by itself, without those that have none', async () => {
    const counts = await countReceiptsByExpense(local.db, [1, 2, 3])
    expect([...counts]).toEqual([
      [1, 2],
      [3, 1],
    ])
    expect((await countReceiptsByExpense(local.db, [])).size).toBe(0)
  })

  it('of what an import added, and not of what it found in Rose', async () => {
    // Statement 7 added the third one. The fourth came with a message whose id is 7 too.
    await local.db.update(transactions).set({ source: 'statement', sourceId: 7 }).where(eq(transactions.id, 3))
    await local.db.update(transactions).set({ source: 'sms', sourceId: 7 }).where(eq(transactions.id, 4))
    expect(await countReceiptsOfImport(local.db, 7)).toBe(1)
    expect(await countReceiptsOfImport(local.db, 8)).toBe(0)
    expect(await fetchIdsOfImport(local.db, 7, [1, 3, 4])).toEqual([3])
    expect(await fetchIdsOfImport(local.db, 7, [])).toEqual([])
  })

  it('and which expenses have any, the latest first, whatever their age, without the deleted ones', async () => {
    const list = async () =>
      (await fetchExpensesWithReceipts(local.db)).map(({ id, receiptCount }) => [id, receiptCount])
    expect(await list()).toEqual([
      [4, 1],
      [1, 2],
      [3, 1],
    ])
    expect((await fetchExpensesWithReceipts(local.db))[0]).toMatchObject({ merchantName: 'Kaveri Electronics' })

    await deleteTransaction(local.db, 4)
    expect(await list()).toEqual([
      [1, 2],
      [3, 1],
    ])
    expect(await countAllReceipts(local.db)).toBe(3)
  })

  it('has the rows of a receipt by its id', async () => {
    const [{ id }] = await fetchReceipts(local.db, 3)
    expect(await fetchReceiptRow(local.db, id)).toMatchObject({ transactionId: 3 })
    expect(await fetchReceiptRow(local.db, 999)).toBeNull()
  })
})
