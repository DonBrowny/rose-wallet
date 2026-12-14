import * as fs from 'fs'
import * as path from 'path'
import { FIXTURE_PASSWORD } from './fixtures/statement-sheet-fixture'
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

  it('refuses a key length AES does not have', () => {
    expect(() =>
      quickStatementCrypto.aesCbcDecrypt(new Uint8Array(10), new Uint8Array(16), new Uint8Array(16))
    ).toThrow('10-byte key')
  })
})
