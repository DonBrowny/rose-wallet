import * as fs from 'fs'
import * as path from 'path'
import { FIXTURE_PASSWORD } from './fixtures/statement-sheet-fixture'
import { nodeStatementCrypto } from './node-statement-crypto'
import { quickStatementCrypto } from './quick-statement-crypto'
import { readStatementSheet } from './read-statement-sheet'

// react-native-quick-crypto needs the native module, so Node's crypto stands in for it,
// shaped the way quick-crypto 0.7 behaves: hash.update takes an ArrayBuffer and digest
// returns a Buffer; decipher.update and final return ArrayBuffers.
jest.mock('react-native-quick-crypto', () => {
  const node = jest.requireActual('crypto')
  const toBuffer = (data: ArrayBuffer | Uint8Array) =>
    data instanceof ArrayBuffer ? Buffer.from(data) : Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  const toArrayBuffer = (buffer: Buffer) =>
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  return {
    __esModule: true,
    default: {
      createHash(algorithm: string) {
        const hash = node.createHash(algorithm)
        return {
          update(data: ArrayBuffer) {
            if (!(data instanceof ArrayBuffer)) throw new Error('expected an ArrayBuffer')
            hash.update(toBuffer(data))
            return this
          },
          digest: () => hash.digest(),
        }
      },
      createDecipheriv(algorithm: string, key: Uint8Array, iv: Uint8Array) {
        const decipher = node.createDecipheriv(algorithm, toBuffer(key), toBuffer(iv))
        return {
          setAutoPadding(pad: boolean) {
            decipher.setAutoPadding(pad)
            return this
          },
          update: (data: Uint8Array) => toArrayBuffer(decipher.update(toBuffer(data))),
          final: () => toArrayBuffer(decipher.final()),
        }
      },
    },
  }
})

// The native spin hash (Kotlin, MessageDigest) stands in as Node's crypto, with the same
// base64 interface.
jest.mock('rose-sms-reader', () => {
  const node = jest.requireActual('crypto')
  return {
    officeSpinHash: async (algorithm: string, saltBase64: string, passwordBase64: string, spinCount: number) => {
      const name = algorithm.toLowerCase()
      let digest: Buffer = node
        .createHash(name)
        .update(Buffer.concat([Buffer.from(saltBase64, 'base64'), Buffer.from(passwordBase64, 'base64')]))
        .digest()
      const iterator = Buffer.alloc(4)
      for (let i = 0; i < spinCount; i++) {
        iterator.writeUInt32LE(i)
        digest = node
          .createHash(name)
          .update(Buffer.concat([iterator, digest]))
          .digest()
      }
      return digest.toString('base64')
    },
  }
})

const ENCRYPTED = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures/agile-encrypted.xlsx')))

describe('quickStatementCrypto', () => {
  it('decrypts a password-protected statement', async () => {
    const result = await readStatementSheet(ENCRYPTED, { crypto: quickStatementCrypto, password: FIXTURE_PASSWORD })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.rows.flat()).toContain('Txn Date')
  })

  it('reports a wrong password', async () => {
    const result = await readStatementSheet(ENCRYPTED, { crypto: quickStatementCrypto, password: 'nope' })

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'wrong-password' }) })
  })

  it('hashes with each algorithm an Office file may name', () => {
    const data = new TextEncoder().encode('abc')

    expect(Buffer.from(quickStatementCrypto.hash('SHA1', data) as Uint8Array).toString('hex')).toBe(
      'a9993e364706816aba3e25717850c26c9cd0d89d'
    )
    for (const [algorithm, length] of [
      ['SHA256', 32],
      ['SHA384', 48],
      ['SHA512', 64],
    ] as const) {
      expect((quickStatementCrypto.hash(algorithm, data) as Uint8Array).length).toBe(length)
    }
  })

  it('spins the password hash natively, as the reference implementation does', async () => {
    const salt = Uint8Array.from({ length: 16 }, (_, index) => index)
    const password = new TextEncoder().encode('p\u0000w\u0000')

    const native = await quickStatementCrypto.spinHash('SHA1', salt, password, 1000)

    expect(native).toEqual(await nodeStatementCrypto.spinHash('SHA1', salt, password, 1000))
  })

  it('refuses a key length AES does not have', () => {
    expect(() =>
      quickStatementCrypto.aesCbcDecrypt(new Uint8Array(10), new Uint8Array(16), new Uint8Array(16))
    ).toThrow('10-byte key')
  })
})
