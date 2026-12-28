import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { encryptBytes, tryDecryptBytes } from './secure-bytes'
import { generateSecret, setEncryptionSecret } from './secure-text'

// Real AES-GCM: the library's own Jest mock is Node's crypto.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// Every byte there is, so nothing on the way reads them as text.
const PLAIN = new Uint8Array(1000).map((_, index) => index % 256)

beforeEach(() => setEncryptionSecret(generateSecret()))

it('gives back the bytes that went in', () => {
  expect([...tryDecryptBytes(encryptBytes(PLAIN))!]).toEqual([...PLAIN])
  expect(tryDecryptBytes(encryptBytes(new Uint8Array()))).toHaveLength(0)
})

it('has none of them in clear, and is another value each time', () => {
  const encrypted = Buffer.from(encryptBytes(PLAIN))
  expect(encrypted.includes(Buffer.from(PLAIN.slice(100, 108)))).toBe(false)
  expect(encrypted.equals(encryptBytes(PLAIN))).toBe(false)
})

// In the IV, in the tag, at the start and at the end of the rest.
it.each([0, 12, 28, 1027])('gives null after byte %d has changed', (at) => {
  const encrypted = encryptBytes(PLAIN)
  encrypted[at] ^= 1
  expect(tryDecryptBytes(encrypted)).toBeNull()
})

it.each([0, 10, 27, 28, 1027])('gives null when only the first %d bytes are there', (length) => {
  expect(tryDecryptBytes(encryptBytes(PLAIN).slice(0, length))).toBeNull()
})

it('gives null with another secret, and with none', () => {
  const encrypted = encryptBytes(PLAIN)
  setEncryptionSecret(generateSecret())
  expect(tryDecryptBytes(encrypted)).toBeNull()
  storage.remove(MMKV_KEYS.APP.SMS_SECRET)
  expect(tryDecryptBytes(encrypted)).toBeNull()
  expect(() => encryptBytes(PLAIN)).toThrow('Encryption secret not configured')
})
