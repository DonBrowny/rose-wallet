import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReviewTxn } from '@/types/sms-parsing'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import {
  deletePatternSamplesByName,
  encryptPlainPatternSamples,
  getPatternSamplesByName,
  hasPlainPatternSamples,
  setPatternSamplesByName,
} from './pattern-samples'
import { storage } from './storage'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

const KEY = MMKV_KEYS.PATTERNS.DISCOVERY_SAMPLES_V2

const sample = (smsId: number): ReviewTxn => ({
  smsId,
  amount: 480,
  type: 'debit',
  merchantRaw: 'BLUE TOKAI',
  date: 1,
  sender: 'AD-HDFCBK-S',
  body: 'Rs.480.00 debited to BLUE TOKAI',
})

beforeEach(() => {
  storage.clearAll()
  setEncryptionSecret('test-secret')
})

describe('pattern samples', () => {
  it('has none before any are stored, and none for another name', () => {
    expect(getPatternSamplesByName('a')).toEqual([])
    setPatternSamplesByName('a', [sample(1)])
    expect(getPatternSamplesByName('b')).toEqual([])
  })

  it('keeps the samples of each name, the last ones written', () => {
    setPatternSamplesByName('a', [sample(1)])
    setPatternSamplesByName('b', [sample(2)])
    setPatternSamplesByName('a', [sample(3)])

    expect(getPatternSamplesByName('a')).toEqual([sample(3)])
    expect(getPatternSamplesByName('b')).toEqual([sample(2)])
  })

  it('stores no message text in the clear', () => {
    setPatternSamplesByName('a', [sample(1)])

    expect(storage.getString(KEY)).not.toMatch(/BLUE TOKAI|HDFCBK|\{/)
  })

  it('deletes the samples of one name', () => {
    setPatternSamplesByName('a', [sample(1)])
    setPatternSamplesByName('b', [sample(2)])
    deletePatternSamplesByName('a')
    deletePatternSamplesByName('missing')

    expect(getPatternSamplesByName('a')).toEqual([])
    expect(getPatternSamplesByName('b')).toEqual([sample(2)])
  })

  it.each(['{broken', 'not encrypted text'])('reads %p as no samples, and can store new ones over it', (stored) => {
    storage.set(KEY, stored)

    expect(getPatternSamplesByName('a')).toEqual([])
    setPatternSamplesByName('a', [sample(1)])
    expect(getPatternSamplesByName('a')).toEqual([sample(1)])
  })
})

describe('samples from before they were encrypted', () => {
  it('are encrypted once, and stay the same', () => {
    storage.set(KEY, JSON.stringify({ a: [sample(1)] }))
    expect(hasPlainPatternSamples()).toBe(true)
    expect(getPatternSamplesByName('a')).toEqual([sample(1)])

    encryptPlainPatternSamples()

    const stored = storage.getString(KEY)
    expect(stored).not.toContain('BLUE TOKAI')
    expect(hasPlainPatternSamples()).toBe(false)
    expect(getPatternSamplesByName('a')).toEqual([sample(1)])

    encryptPlainPatternSamples()
    expect(storage.getString(KEY)).toBe(stored)
  })

  it('are nothing to do on a new install', () => {
    encryptPlainPatternSamples()

    expect(hasPlainPatternSamples()).toBe(false)
    expect(storage.getString(KEY)).toBeUndefined()
  })
})
