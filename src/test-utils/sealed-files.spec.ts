import * as fs from 'fs'
import * as path from 'path'
import { HEAD_BYTES, PIECE_EXTRA, seal, unseal } from './sealed-files'

const MODULE = path.join(__dirname, '../../modules/rose-sealed-files')
const KEY = Buffer.alloc(32, 7)
const read = (file: string) => fs.readFileSync(path.join(MODULE, file), 'utf8')

// SealedFormatTest.kt does the same on the same file, so that what the specs seal is what a phone seals.
it('makes and opens the example of the format, byte for byte', () => {
  const example = Object.fromEntries(
    read('format/example.properties')
      .split('\n')
      .filter((line) => line.includes('=') && !line.startsWith('#'))
      .map((line) => line.split('='))
  )
  const bytes = (name: string) => Buffer.from(example[name], 'hex')
  let used = 0
  const random = (count: number) => bytes('random').subarray(used, (used += count))

  expect(seal(bytes('plain'), bytes('key'), Number(example.pieceBytes), random).equals(bytes('sealed'))).toBe(true)
  expect(unseal(bytes('sealed'), bytes('key')).toString()).toBe('Invoice KE/2026/1187, two years of warranty. ₹5,539')
})

it('opens what it sealed, whatever its length', () => {
  for (const length of [0, 1, 99, 100, 101, 250]) {
    const plain = Buffer.alloc(length, 'receipt')
    const sealed = seal(plain, KEY, 100)
    expect(sealed).toHaveLength(HEAD_BYTES + Math.max(1, Math.ceil(length / 100)) * PIECE_EXTRA + length)
    expect(unseal(sealed, KEY).equals(plain)).toBe(true)
  }
})

it('has the same length of a piece as the app', () => {
  expect(read('android/src/main/java/expo/modules/rosesealedfiles/SealedFormat.kt')).toContain(
    'const val PIECE_BYTES = 1024 * 1024'
  )
})
