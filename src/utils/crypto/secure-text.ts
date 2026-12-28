import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { Buffer } from 'buffer'
import crypto from 'react-native-quick-crypto'

export const IV_LENGTH = 12
export const LEGACY_SECRET = 'rose-wallet-aes-secret'

export function deriveKey(secret: string) {
  return crypto.createHash('sha256').update(secret).digest()
}

export function generateSecret() {
  return crypto.randomBytes(32).toString('hex')
}

export function getEncryptionSecret() {
  return storage.getString(MMKV_KEYS.APP.SMS_SECRET)
}

export function setEncryptionSecret(secret: string) {
  storage.set(MMKV_KEYS.APP.SMS_SECRET, secret)
}

export function encryptTextWithSecret(plain: string, secret: string): string {
  if (!plain) return ''
  const key = deriveKey(secret)
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`
}

export function decryptTextWithSecret(enc: string, secret: string): string {
  if (!enc) return ''
  const [ivHex, tagHex, ctHex] = enc.split(':')
  if (!ivHex || !tagHex || !ctHex) {
    throw new Error('Invalid encrypted text format')
  }
  const key = deriveKey(secret)
  const iv = Buffer.from(ivHex, 'hex')
  const ct = Buffer.from(ctHex, 'hex')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  // setAuthTag is typed for quick-crypto's own Buffer
  decipher.setAuthTag(crypto.Buffer.from(tagHex, 'hex'))
  const dec = Buffer.concat([decipher.update(ct), decipher.final()])
  return dec.toString('utf8')
}

/**
 * The plain text, or null when `enc` cannot be read with `secret`: a malformed value, or one
 * the cipher rejects (wrong secret, or a tag that does not match).
 */
export function tryDecryptTextWithSecret(enc: string, secret: string): string | null {
  try {
    return decryptTextWithSecret(enc, secret)
  } catch {
    return null
  }
}

export function requireEncryptionSecret(): string {
  const secret = getEncryptionSecret()
  if (!secret) {
    throw new Error('Encryption secret not configured. Run migration first.')
  }
  return secret
}

export function encryptText(plain: string) {
  return encryptTextWithSecret(plain, requireEncryptionSecret())
}

export function decryptText(enc: string) {
  return decryptTextWithSecret(enc, requireEncryptionSecret())
}

/**
 * decryptText for a stored value that may be unreadable: null for that value, so one bad row
 * does not fail a whole list. A missing secret is a set-up error and still throws.
 */
export function tryDecryptText(enc: string): string | null {
  return tryDecryptTextWithSecret(enc, requireEncryptionSecret())
}
