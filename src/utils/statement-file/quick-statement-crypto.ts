import crypto from 'react-native-quick-crypto'
import { officeSpinHash } from 'rose-sms-reader'
import { base64ToBytes, bytesToBase64 } from './bytes'
import type { StatementCrypto, StatementHashAlgorithm } from './types'

// App only: the StatementCrypto behind password-protected statements, on
// react-native-quick-crypto and the app's native module. The local command and specs
// use nodeStatementCrypto.

const HASH_NAMES: Record<StatementHashAlgorithm, string> = {
  SHA1: 'sha1',
  SHA256: 'sha256',
  SHA384: 'sha384',
  SHA512: 'sha512',
}

// quick-crypto returns its own Buffer; callers get a plain Uint8Array
function toBytes(data: Uint8Array): Uint8Array {
  return new Uint8Array(data)
}

function aesCbcName(key: Uint8Array): 'aes-128-cbc' | 'aes-192-cbc' | 'aes-256-cbc' {
  if (key.length === 16) return 'aes-128-cbc'
  if (key.length === 24) return 'aes-192-cbc'
  if (key.length === 32) return 'aes-256-cbc'
  throw new Error(`quickStatementCrypto: no AES for a ${key.length}-byte key`)
}

function hash(algorithm: StatementHashAlgorithm, data: Uint8Array): Uint8Array {
  return toBytes(crypto.createHash(HASH_NAMES[algorithm]).update(data).digest())
}

// The password hash runs 100,000 spins. Calling quick-crypto once per spin blocked the JS
// thread for close to a minute on an emulator, so the loop runs natively, off the JS thread.
async function spinHash(
  algorithm: StatementHashAlgorithm,
  salt: Uint8Array,
  password: Uint8Array,
  spinCount: number
): Promise<Uint8Array> {
  return base64ToBytes(await officeSpinHash(algorithm, bytesToBase64(salt), bytesToBase64(password), spinCount))
}

export const quickStatementCrypto: StatementCrypto = {
  hash,
  spinHash,
  aesCbcDecrypt(key, iv, data) {
    const decipher = crypto.createDecipheriv(aesCbcName(key), key, iv).setAutoPadding(false)
    const first = toBytes(decipher.update(data))
    const last = toBytes(decipher.final())
    const result = new Uint8Array(first.length + last.length)
    result.set(first)
    result.set(last, first.length)
    return result
  },
}
