import type { RoseSealedFiles } from '@/services/receipts/rose-sealed-files'
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'
import * as fs from 'fs'
import * as path from 'path'

// What modules/rose-sealed-files does on a phone, on this computer's files. Specs only. The format is written down in
// SealedFormat.kt; format/example.properties beside it holds the two together.

export const PIECE_BYTES = 1024 * 1024
/** Of the whole file, and of each piece beside its plain bytes. */
export const HEAD_BYTES = 28
export const PIECE_EXTRA = 28

const NAME = Buffer.from('RSF1')

type Random = (count: number) => Buffer

const failure = (code: string, message: string) => Object.assign(new Error(message), { code })

const number = (value: number) => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}

export function seal(
  plain: Uint8Array,
  key: Uint8Array,
  pieceBytes = PIECE_BYTES,
  random: Random = randomBytes
): Buffer {
  const count = Math.max(1, Math.ceil(plain.length / pieceBytes))
  const head = Buffer.concat([NAME, random(16), number(pieceBytes), number(count)])
  const pieces = Array.from({ length: count }, (_, place) => {
    const nonce = random(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.concat([head, number(place)]))
    const encrypted = [cipher.update(plain.subarray(place * pieceBytes, (place + 1) * pieceBytes)), cipher.final()]
    return Buffer.concat([nonce, ...encrypted, cipher.getAuthTag()])
  })
  return Buffer.concat([head, ...pieces])
}

/** Throws LOST for one that can't be opened. */
export function unseal(sealed: Buffer, key: Uint8Array): Buffer {
  const head = sealed.subarray(0, HEAD_BYTES)
  if (head.length < HEAD_BYTES || !head.subarray(0, 4).equals(NAME)) throw failure('LOST', 'Not a sealed file')
  const pieceBytes = head.readUInt32BE(20)
  const count = head.readUInt32BE(24)
  const length = sealed.length - HEAD_BYTES - count * PIECE_EXTRA
  if (length < 0 || pieceBytes > PIECE_BYTES || Math.max(1, Math.ceil(length / pieceBytes)) !== count) {
    throw failure('LOST', 'Not as long as its pieces')
  }
  try {
    const pieces = Array.from({ length: count }, (_, place) => {
      const start = HEAD_BYTES + place * (pieceBytes + PIECE_EXTRA)
      const piece = sealed.subarray(start, start + pieceBytes + PIECE_EXTRA)
      const decipher = createDecipheriv('aes-256-gcm', key, piece.subarray(0, 12))
      decipher.setAAD(Buffer.concat([head, number(place)]))
      decipher.setAuthTag(piece.subarray(-16))
      return Buffer.concat([decipher.update(piece.subarray(12, -16)), decipher.final()])
    })
    return Buffer.concat(pieces)
  } catch {
    throw failure('LOST', 'A piece is not what was sealed')
  }
}

const placeOf = (address: string) => address.replace('file://', '')

async function make(to: string, bytes: () => Buffer): Promise<void> {
  // Work of another thread: something else can run before it is done.
  await new Promise(setImmediate)
  fs.mkdirSync(path.dirname(placeOf(to)), { recursive: true })
  if (fs.existsSync(placeOf(to))) throw failure('FAILED', 'There is a file already')
  fs.writeFileSync(placeOf(to), bytes())
}

function sealedAt(from: string): Buffer {
  if (!fs.existsSync(placeOf(from))) throw failure('LOST', 'No such file')
  return fs.readFileSync(placeOf(from))
}

export const sealedFilesOnThisComputer: RoseSealedFiles = {
  sealFile: (from, to, key) => make(to, () => seal(fs.readFileSync(placeOf(from)), key)),
  sealBytes: (bytes, to, key) => make(to, () => seal(bytes, key)),
  openToFile: (from, to, key) => make(to, () => unseal(sealedAt(from), key)),
  openInMemory: async (from, key) => {
    await new Promise(setImmediate)
    return unseal(sealedAt(from), key).toString('base64')
  },
  missing: async (paths) => paths.filter((each) => !fs.existsSync(placeOf(each))),
}
