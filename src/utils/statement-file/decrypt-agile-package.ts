import { base64ToBytes, bytesEqual, concatBytes, fitBytes, uint32LittleEndian, utf16LittleEndian } from './bytes'
import type { StatementCrypto, StatementFileError, StatementHashAlgorithm } from './types'

// ECMA-376 Agile encryption (MS-OFFCRYPTO 2.3.4.10 to 2.3.4.15), the scheme Excel uses for
// password-protected .xlsx files since Office 2010.

const AGILE_VERSION = { major: 4, minor: 4 }
const SEGMENT_LENGTH = 4096
const PACKAGE_SIZE_LENGTH = 8

// Block keys that turn the one password hash into a key per purpose
const VERIFIER_INPUT_BLOCK = new Uint8Array([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79])
const VERIFIER_VALUE_BLOCK = new Uint8Array([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e])
const KEY_VALUE_BLOCK = new Uint8Array([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6])

const HASH_ALGORITHMS = new Set<StatementHashAlgorithm>(['SHA1', 'SHA256', 'SHA384', 'SHA512'])
const KEY_BITS = new Set([128, 192, 256])

interface CipherParams {
  hashAlgorithm: StatementHashAlgorithm
  hashSize: number
  keyBytes: number
  blockSize: number
  salt: Uint8Array
}

interface PasswordKeyEncryptor extends CipherParams {
  spinCount: number
  encryptedVerifierHashInput: Uint8Array
  encryptedVerifierHashValue: Uint8Array
  encryptedKeyValue: Uint8Array
}

interface AgileInfo {
  keyData: CipherParams
  password: PasswordKeyEncryptor
}

export type DecryptResult = { ok: true; bytes: Uint8Array } | { ok: false; error: StatementFileError }

/** Whether an EncryptionInfo stream declares Agile encryption (version 4.4). */
export function isAgileEncryptionInfo(info: Uint8Array): boolean {
  if (info.length < 8) return false
  const major = info[0] | (info[1] << 8)
  const minor = info[2] | (info[3] << 8)
  return major === AGILE_VERSION.major && minor === AGILE_VERSION.minor
}

/**
 * Decrypt the EncryptedPackage stream of an Agile-encrypted workbook. The password is
 * hashed once (the spin loop is the slow part) and the verifier key and package key are
 * all derived from that one result. Nothing is kept after it returns.
 */
export async function decryptAgilePackage(
  encryptionInfo: Uint8Array,
  encryptedPackage: Uint8Array,
  password: string,
  crypto: StatementCrypto
): Promise<DecryptResult> {
  if (!isAgileEncryptionInfo(encryptionInfo))
    return unsupported('Only Agile (Office 2010 and later) encryption is supported')

  let info: AgileInfo
  try {
    info = parseAgileInfo(encryptionInfo)
  } catch (error) {
    return unsupported(error instanceof Error ? error.message : 'Unreadable encryption header')
  }

  const encryptor = info.password
  const passwordHash = await crypto.spinHash(
    encryptor.hashAlgorithm,
    encryptor.salt,
    utf16LittleEndian(password),
    encryptor.spinCount
  )
  const keyFor = async (block: Uint8Array) =>
    fitBytes(await crypto.hash(encryptor.hashAlgorithm, concatBytes(passwordHash, block)), encryptor.keyBytes)
  const iv = fitBytes(encryptor.salt, encryptor.blockSize)

  const verifierInput = fitBytes(
    await crypto.aesCbcDecrypt(await keyFor(VERIFIER_INPUT_BLOCK), iv, encryptor.encryptedVerifierHashInput),
    encryptor.salt.length
  )
  const verifierHash = fitBytes(
    await crypto.aesCbcDecrypt(await keyFor(VERIFIER_VALUE_BLOCK), iv, encryptor.encryptedVerifierHashValue),
    encryptor.hashSize
  )
  const expectedHash = fitBytes(await crypto.hash(encryptor.hashAlgorithm, verifierInput), encryptor.hashSize)
  if (!bytesEqual(verifierHash, expectedHash)) {
    return { ok: false, error: { code: 'wrong-password', message: 'The password is not correct' } }
  }

  const packageKey = fitBytes(
    await crypto.aesCbcDecrypt(await keyFor(KEY_VALUE_BLOCK), iv, encryptor.encryptedKeyValue),
    info.keyData.keyBytes
  )
  return decryptPackage(encryptedPackage, packageKey, info.keyData, crypto)
}

async function decryptPackage(
  encryptedPackage: Uint8Array,
  key: Uint8Array,
  keyData: CipherParams,
  crypto: StatementCrypto
): Promise<DecryptResult> {
  if (encryptedPackage.length < PACKAGE_SIZE_LENGTH) return unreadable('The encrypted package is empty')

  // 8-byte little-endian size; the high word only matters past 4 GB
  const size =
    (encryptedPackage[0] | (encryptedPackage[1] << 8) | (encryptedPackage[2] << 16)) +
    encryptedPackage[3] * 2 ** 24 +
    (encryptedPackage[4] | (encryptedPackage[5] << 8) | (encryptedPackage[6] << 16) | (encryptedPackage[7] << 24)) *
      2 ** 32
  const data = encryptedPackage.subarray(PACKAGE_SIZE_LENGTH)
  if (data.length % keyData.blockSize !== 0 || data.length < size)
    return unreadable('The encrypted package is cut short')

  const output = new Uint8Array(data.length)
  for (let segment = 0, offset = 0; offset < data.length; segment++, offset += SEGMENT_LENGTH) {
    const iv = fitBytes(
      await crypto.hash(keyData.hashAlgorithm, concatBytes(keyData.salt, uint32LittleEndian(segment))),
      keyData.blockSize
    )
    const chunk = data.subarray(offset, Math.min(offset + SEGMENT_LENGTH, data.length))
    output.set(await crypto.aesCbcDecrypt(key, iv, chunk), offset)
  }
  return { ok: true, bytes: output.subarray(0, size) }
}

function parseAgileInfo(encryptionInfo: Uint8Array): AgileInfo {
  // 8 header bytes (version, reserved), then the XML descriptor
  const xml = latin1(encryptionInfo.subarray(8))
  const keyData = attributesOf(xml, 'keyData')
  const encryptedKey = attributesOf(xml, 'encryptedKey')
  if (!keyData || !encryptedKey) throw new Error('No password key encryptor in the encryption header')

  return {
    keyData: cipherParams(keyData),
    password: {
      ...cipherParams(encryptedKey),
      spinCount: positiveInteger(encryptedKey.spinCount, 'spinCount'),
      encryptedVerifierHashInput: base64ToBytes(required(encryptedKey, 'encryptedVerifierHashInput')),
      encryptedVerifierHashValue: base64ToBytes(required(encryptedKey, 'encryptedVerifierHashValue')),
      encryptedKeyValue: base64ToBytes(required(encryptedKey, 'encryptedKeyValue')),
    },
  }
}

function cipherParams(attributes: Record<string, string>): CipherParams {
  if (attributes.cipherAlgorithm !== 'AES') throw new Error(`Unsupported cipher ${attributes.cipherAlgorithm}`)
  if (attributes.cipherChaining !== 'ChainingModeCBC')
    throw new Error(`Unsupported chaining ${attributes.cipherChaining}`)

  const hashAlgorithm = attributes.hashAlgorithm as StatementHashAlgorithm
  if (!HASH_ALGORITHMS.has(hashAlgorithm)) throw new Error(`Unsupported hash ${attributes.hashAlgorithm}`)
  const keyBits = positiveInteger(attributes.keyBits, 'keyBits')
  if (!KEY_BITS.has(keyBits)) throw new Error(`Unsupported key size ${keyBits}`)

  return {
    hashAlgorithm,
    hashSize: positiveInteger(attributes.hashSize, 'hashSize'),
    keyBytes: keyBits / 8,
    blockSize: positiveInteger(attributes.blockSize, 'blockSize'),
    salt: base64ToBytes(required(attributes, 'saltValue')),
  }
}

/** Attributes of the first element with this local name (any namespace prefix). */
function attributesOf(xml: string, localName: string): Record<string, string> | null {
  const element = new RegExp(`<(?:[\\w-]+:)?${localName}\\b([^>]*)>`).exec(xml)
  if (!element) return null
  const attributes: Record<string, string> = {}
  for (const [, name, value] of element[1].matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attributes[name] = value
  return attributes
}

function required(attributes: Record<string, string>, name: string): string {
  const value = attributes[name]
  if (!value) throw new Error(`Missing ${name} in the encryption header`)
  return value
}

function positiveInteger(value: string | undefined, name: string): number {
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) throw new Error(`Invalid ${name} in the encryption header`)
  return number
}

// The descriptor is UTF-8 XML; every value read from it is ASCII
function latin1(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return text
}

function unsupported(message: string): DecryptResult {
  return { ok: false, error: { code: 'unsupported-encryption', message } }
}

function unreadable(message: string): DecryptResult {
  return { ok: false, error: { code: 'unreadable', message } }
}
