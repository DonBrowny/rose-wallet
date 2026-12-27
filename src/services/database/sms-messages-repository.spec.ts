import { SMS_MATCH_STATUS, smsMessages } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { withFlippedTag } from '@/test-utils/secure-text'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { eq } from 'drizzle-orm'
import { getUnmatchedSms, storeSms } from './sms-messages-repository'

// Real AES-GCM: the library's own Jest mock is Node's crypto, which 1.x follows.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// The repository runs against the local test database.
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({
  getDrizzleDb: () => mockDb,
}))

const SECRET = 'a3f1c2e4b5d60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'

// Synthetic messages only.
const GOOD = { sender: 'VM-TESTBK', body: 'Rs.120.00 debited from A/c XX1234 at Corner Dairy', date: 1772524800000 }
const BAD = { sender: 'AD-OTHRBK', body: 'Rs.45.50 debited from A/c XX5678 at Bus Depot', date: 1772611200000 }

describe('getUnmatchedSms', () => {
  let local: LocalSqliteDb
  let dbFile: string

  beforeEach(async () => {
    setEncryptionSecret(SECRET)
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    mockDb = local.db
  })

  afterEach(() => {
    jest.restoreAllMocks()
    storage.remove(MMKV_KEYS.APP.SMS_SECRET)
    local.client.close()
    removeDbFile(dbFile)
    mockDb = undefined
  })

  function storedRows() {
    return local.db.select().from(smsMessages).orderBy(smsMessages.id)
  }

  it('returns the readable rows and leaves out a row whose body cannot be decrypted', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await storeSms([GOOD, BAD], SMS_MATCH_STATUS.Unmatched)
    const [good, bad] = await storedRows()
    const corruptedBody = withFlippedTag(bad.body)
    await local.db.update(smsMessages).set({ body: corruptedBody }).where(eq(smsMessages.id, bad.id))

    const queue = await getUnmatchedSms()

    expect(queue).toEqual([{ id: good.id, ...GOOD, matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: false }])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain(`ids ${bad.id}`)
    expect(warn.mock.calls[0][0]).not.toContain(corruptedBody)
    // The unreadable row is left as it was.
    const [stored] = await local.db.select().from(smsMessages).where(eq(smsMessages.id, bad.id))
    expect(stored).toMatchObject({ body: corruptedBody, sender: bad.sender, matchStatus: SMS_MATCH_STATUS.Unmatched })
  })

  it('returns every row and logs nothing when all rows are readable', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await storeSms([GOOD, BAD], SMS_MATCH_STATUS.Unmatched)
    const [good, other] = await storedRows()

    expect(await getUnmatchedSms()).toEqual([
      { id: good.id, ...GOOD, matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: false },
      { id: other.id, ...BAD, matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: false },
    ])
    expect(warn).not.toHaveBeenCalled()
  })
})
