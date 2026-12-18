import { smsMessages } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { withFlippedTag } from '@/test-utils/secure-text'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import {
  decryptText,
  decryptTextWithSecret,
  encryptTextWithSecret,
  generateSecret,
  getEncryptionSecret,
  LEGACY_SECRET,
} from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { smsEncryptionMigration } from './sms-encryption-migration'

// Real AES-GCM: the library's own Jest mock is Node's crypto, which 1.x follows.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// The migration runs against the local test database.
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({
  getDrizzleDb: () => mockDb,
}))

// Synthetic messages only.
const MESSAGES = [
  { sender: 'VM-TESTBK', body: 'Rs.120.00 debited from A/c XX1234 at Corner Dairy' },
  { sender: 'AD-OTHRBK', body: 'Rs.45.50 debited from A/c XX5678 at Bus Depot ₹' },
]

describe('smsEncryptionMigration', () => {
  let local: LocalSqliteDb
  let dbFile: string

  beforeEach(async () => {
    storage.remove(MMKV_KEYS.APP.SMS_SECRET)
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

  async function insertSms(sender: string, body: string): Promise<number> {
    const [row] = await local.db
      .insert(smsMessages)
      .values({ sender, body, dateTime: new Date(2026, 2, 3, 8, 0) })
      .returning({ id: smsMessages.id })
    return row.id
  }

  function storedRows() {
    return local.db.select().from(smsMessages).orderBy(smsMessages.id)
  }

  it('only sets a secret when there are no messages', async () => {
    expect(smsEncryptionMigration.shouldRun()).toBe(true)

    await smsEncryptionMigration.run()

    expect(getEncryptionSecret()).toMatch(/^[0-9a-f]{64}$/)
    expect(smsEncryptionMigration.shouldRun()).toBe(false)
    expect(await storedRows()).toEqual([])
  })

  it('re-encrypts messages written with the legacy secret under the new secret', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    for (const message of MESSAGES) {
      await insertSms(
        encryptTextWithSecret(message.sender, LEGACY_SECRET),
        encryptTextWithSecret(message.body, LEGACY_SECRET)
      )
    }

    await smsEncryptionMigration.run()

    const rows = await storedRows()
    expect(rows.map((row) => ({ sender: decryptText(row.sender), body: decryptText(row.body) }))).toEqual(MESSAGES)
    expect(() => decryptTextWithSecret(rows[0].body, LEGACY_SECRET)).toThrow()
    expect(warn).not.toHaveBeenCalled()
  })

  it('leaves a message it cannot decrypt exactly as it is, and finishes', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const legacy = await insertSms(
      encryptTextWithSecret(MESSAGES[0].sender, LEGACY_SECRET),
      encryptTextWithSecret(MESSAGES[0].body, LEGACY_SECRET)
    )
    const otherSecret = generateSecret()
    await insertSms(
      encryptTextWithSecret(MESSAGES[1].sender, otherSecret),
      encryptTextWithSecret(MESSAGES[1].body, otherSecret)
    )
    // Readable sender, corrupted body: the whole row is left alone.
    await insertSms(
      encryptTextWithSecret(MESSAGES[1].sender, LEGACY_SECRET),
      withFlippedTag(encryptTextWithSecret(MESSAGES[1].body, LEGACY_SECRET))
    )
    const before = await storedRows()

    await expect(smsEncryptionMigration.run()).resolves.toBeUndefined()

    expect(getEncryptionSecret()).toMatch(/^[0-9a-f]{64}$/)
    const after = await storedRows()
    expect(after.filter((row) => row.id !== legacy)).toEqual(before.filter((row) => row.id !== legacy))
    const [migrated] = after.filter((row) => row.id === legacy)
    expect({ sender: decryptText(migrated.sender), body: decryptText(migrated.body) }).toEqual(MESSAGES[0])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('left 2 SMS as they were')
  })
})
