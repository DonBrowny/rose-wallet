import { MMKV_KEYS } from '@/types/mmkv-keys'
import { getEncryptionSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { storage } from '@/utils/mmkv/storage'
import { appMigrations, runMigrations } from '.'
import { patternSamplesEncryptionMigration } from './pattern-samples-encryption-migration'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

const KEY = MMKV_KEYS.PATTERNS.DISCOVERY_SAMPLES_V2
const SAMPLES = [{ smsId: 1, body: 'Rs.480.00 debited to BLUE TOKAI' }]

beforeEach(() => {
  storage.clearAll()
  setEncryptionSecret('test-secret')
})

describe('patternSamplesEncryptionMigration', () => {
  it('encrypts the samples of an older version, then has nothing left to do', async () => {
    storage.set(KEY, JSON.stringify({ a: SAMPLES }))

    expect(await runMigrations([patternSamplesEncryptionMigration])).toEqual({ success: true })

    expect(storage.getString(KEY)).not.toContain('BLUE TOKAI')
    expect(getPatternSamplesByName('a')).toEqual(SAMPLES)
    expect(getEncryptionSecret()).toBe('test-secret')
    expect(patternSamplesEncryptionMigration.shouldRun()).toBe(false)
  })

  it('runs at start-up, after the migration that makes the secret', () => {
    const ids = appMigrations.map(({ id }) => id)

    expect(ids.indexOf('pattern-samples-encryption')).toBeGreaterThan(ids.indexOf('sms-encryption-v1'))
  })
})
