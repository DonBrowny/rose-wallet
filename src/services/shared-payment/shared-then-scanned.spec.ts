import { categories, merchants, scanLinks, SMS_MATCH_STATUS, smsMessages, transactions } from '@/db/schema'
import { getExpenseStats } from '@/services/database/transactions-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { fetchReviewQueue } from '@/services/sms-parsing/review-queue'
import { scanMessages } from '@/services/sms-parsing/scan-messages'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { Platform } from 'react-native'
import { checkSMSPermission, readSMS } from 'rose-sms-reader'
import { addSharedPayment, undoSharedPayment, type SavedSharedPayment } from './save-shared-payment'

// A payment that is shared, and whose bank message a scan reads after that. Only the native readers are replaced.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('rose-sms-reader', () => ({
  isAvailable: jest.fn(async () => true),
  checkSMSPermission: jest.fn(),
  readSMS: jest.fn(),
}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const REFERENCE = '609218852764'
const MESSAGE = `Sent Rs.480.00\nFrom HDFC Bank A/C *4321\nTo BLUE TOKAI COFFEE\nOn 28/12/26\nRef ${REFERENCE}\nNot You?\nCall 00000000000`
const BOX = { x: 0, y: 0, width: 10, height: 10 }

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  resetPhone()
  storage.clearAll()
  setEncryptionSecret('test-secret')
  jest.replaceProperty(Platform, 'OS', 'android')
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 }))
  jest.mocked(checkSMSPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
  jest.mocked(readSMS).mockResolvedValue({
    messages: [{ id: '1', body: MESSAGE, address: 'AD-HDFCBK-S', date: Date.now() - 60_000, read: true, type: 1 }],
  })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values({ id: 1, name: 'Food' })
  await local.db.insert(merchants).values({ id: 1, name: 'Blue Tokai Coffee' })
})

afterEach(() => {
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
})

const share = () =>
  addSharedPayment(
    local.db,
    {
      amount: 480,
      occurredAt: new Date(),
      merchantName: 'Blue Tokai Coffee',
      reference: REFERENCE,
      bank: null,
      account: null,
    },
    { merchantId: 1, categoryId: 1, isCategoryPicked: false },
    {
      image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
      crop: BOX,
      marks: { amount: BOX },
      reading: { amount: 480 },
      app: 'gpay',
    },
    null
  ) as Promise<SavedSharedPayment>

const state = async () => ({
  message: (await local.db.select().from(smsMessages)).map(({ matchStatus, takenBack }) => ({
    matchStatus,
    takenBack,
  })),
  links: (await local.db.select().from(scanLinks)).length,
  waiting: (await fetchReviewQueue()).map(({ amount }) => amount),
  stats: await getExpenseStats(local.db),
})

it('is linked to its message without a question, and once it is taken back the message waits again', async () => {
  const saved = await share()
  await scanMessages()
  expect(await state()).toEqual({
    message: [{ matchStatus: SMS_MATCH_STATUS.Matched, takenBack: false }],
    links: 1,
    waiting: [],
    stats: { total: 480, count: 1 },
  })

  await undoSharedPayment(local.db, saved)
  expect(await local.db.select().from(transactions)).toEqual([])
  expect(phoneFiles()).toEqual([])
  expect(await state()).toEqual({
    message: [{ matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: false }],
    links: 0,
    waiting: [480],
    stats: { total: 0, count: 0 },
  })
})
