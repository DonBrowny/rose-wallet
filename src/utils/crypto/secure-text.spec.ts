import { withFlippedTag } from '@/test-utils/secure-text'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import {
  decryptText,
  encryptText,
  encryptTextWithSecret,
  generateSecret,
  setEncryptionSecret,
  tryDecryptText,
} from './secure-text'

// Real AES-GCM: the library's own Jest mock is Node's crypto, which 1.x follows.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

const SECRET = 'a3f1c2e4b5d60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'

describe('tryDecryptText', () => {
  beforeEach(() => {
    setEncryptionSecret(SECRET)
  })

  afterEach(() => {
    storage.remove(MMKV_KEYS.APP.SMS_SECRET)
  })

  it('reads a value it encrypted', () => {
    const plain = 'Rs.1,250.00 debited from A/c XX1234. Avl Bal ₹45,678.90 💸'
    const enc = encryptText(plain)

    expect(enc).toMatch(/^[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/)
    expect(tryDecryptText(enc)).toBe(plain)
  })

  it('gives null for a value whose tag does not match, where decryptText throws', () => {
    const enc = withFlippedTag(encryptText('VM-TESTBK'))

    expect(tryDecryptText(enc)).toBeNull()
    expect(() => decryptText(enc)).toThrow()
  })

  it('gives null for a value encrypted with another secret', () => {
    expect(tryDecryptText(encryptTextWithSecret('VM-TESTBK', generateSecret()))).toBeNull()
  })

  it('gives null for a malformed value', () => {
    expect(tryDecryptText('VM-TESTBK')).toBeNull()
    expect(tryDecryptText('abcd:ef01')).toBeNull()
  })

  it('throws when no secret is configured', () => {
    const enc = encryptText('VM-TESTBK')
    storage.remove(MMKV_KEYS.APP.SMS_SECRET)

    expect(() => tryDecryptText(enc)).toThrow('Encryption secret not configured')
  })
})
