import { Buffer } from 'buffer'
import crypto from 'react-native-quick-crypto'
import { deriveKey, getEncryptionSecret, IV_LENGTH, requireEncryptionSecret } from './secure-text'

const TAG_LENGTH = 16

/** Bytes encrypted as message text is (secure-text.ts: AES-256-GCM, the same secret): the IV, the tag, then the rest. */
export function encryptBytes(plain: Uint8Array): Uint8Array {
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(requireEncryptionSecret()), iv)
  const encrypted = [cipher.update(Buffer.from(plain)), cipher.final()]
  return Buffer.concat([iv, cipher.getAuthTag(), ...encrypted])
}

/** The plain bytes, or null when they cannot be read: cut short, changed, or encrypted with another secret. */
export function tryDecryptBytes(encrypted: Uint8Array): Buffer | null {
  const secret = getEncryptionSecret()
  if (!secret || encrypted.length < IV_LENGTH + TAG_LENGTH) return null
  const bytes = Buffer.from(encrypted)
  const start = IV_LENGTH + TAG_LENGTH
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(secret), bytes.subarray(0, IV_LENGTH))
    // setAuthTag is typed for quick-crypto's own Buffer
    decipher.setAuthTag(crypto.Buffer.from(bytes.subarray(IV_LENGTH, start)))
    return Buffer.concat([decipher.update(bytes.subarray(start)), decipher.final()])
  } catch {
    return null
  }
}
