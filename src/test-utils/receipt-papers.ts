import { ImageReadError } from '@/services/image-reader/image-read-error'
import { PdfError } from '@/services/pdf/pdf-error'
import type { OpenPdf } from '@/types/pdf'
import type { ImageCopy, ImageLimits } from '@/types/read-image'
import type { CheckedFile } from '@/types/receipt-file'
import * as fs from 'fs'
import * as path from 'path'
import { phonePath } from './phone-files'

// Made-up receipts, and what a phone does with them, for specs of code that keeps receipts. They are no real images and
// no real PDFs: the first bytes are right, and the size and the words stand in them. With the files of phone-files.ts:
//
//   jest.mock('@/services/image-reader/image-reader')
//   jest.mock('@/services/pdf/pdf-pages')
//   beforeEach(() => workWithPapers({ shrinkImage, openPdf, drawPage, closePdf }))

export const WORDS = 'Kaveri Electronics, mixer grinder, Rs 5,539'
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])
const COPIES = phonePath('no_backup', 'receipt-copies')

const photo = (width: number, height: number) =>
  Buffer.concat([JPEG, Buffer.from(` ${width}x${height} ${WORDS} `), Buffer.alloc(3000, 7)])
export const pdf = (pages = 2, size = 3000) =>
  Buffer.concat([Buffer.from(`%PDF-1.4 ${pages} pages 595x842 ${WORDS} `), Buffer.alloc(size, 8), Buffer.from('%%EOF')])

let made = 0

/** As checkFile() gives a file: a plain copy in its folder. */
function plainCopy(kind: CheckedFile['kind'], bytes: Uint8Array): CheckedFile {
  fs.mkdirSync(COPIES, { recursive: true })
  const place = path.join(COPIES, `copy-${++made}`)
  fs.writeFileSync(place, bytes)
  return { uri: `file://${place}`, kind, size: bytes.length }
}

export const takenPhoto = (width = 3024, height = 4032) => plainCopy('photo', photo(width, height))
export const chosenPdf = (bytes: Uint8Array = pdf()) => plainCopy('pdf', bytes)

const read = (address: string) => fs.readFileSync(address.replace('file://', ''))
const sizeIn = (bytes: Buffer) => {
  const [, width, height] = /(\d+)x(\d+)/.exec(bytes.toString('latin1')) ?? []
  return { width: Number(width), height: Number(height) }
}

/** As ImageLimits.kt. */
async function shrink(address: string, limits: ImageLimits): Promise<ImageCopy> {
  await new Promise(setImmediate)
  const bytes = read(address)
  if (!bytes.subarray(0, 4).equals(JPEG)) throw new ImageReadError('NOT_AN_IMAGE', 'no image')
  const { width, height } = sizeIn(bytes)
  const { maxWidth = Infinity, maxPixels = 8_000_000, maxSide = Infinity } = limits
  const scale = Math.min(
    1,
    maxWidth / width,
    maxSide / Math.max(width, height),
    Math.sqrt(maxPixels / (width * height))
  )
  const size = { width: Math.round(width * scale), height: Math.round(height * scale) }
  const folder = phonePath('no_backup', 'image-copies')
  fs.mkdirSync(folder, { recursive: true })
  const copy = path.join(folder, `${++made}.jpg`)
  fs.writeFileSync(copy, photo(size.width, size.height))
  return { path: copy, ...size }
}

const openFiles = new Map<string, string>()

/** As OpenPdfs.kt: the file is gone when it can't be opened, and when it is closed. */
async function open(address: string): Promise<OpenPdf> {
  await new Promise(setImmediate)
  const place = address.replace('file://', '')
  if (path.dirname(place) !== COPIES) throw new PdfError('READ_FAILED', 'not in the folder of plain copies')
  const text = read(address).toString('latin1')
  const needsPassword = text.includes('password')
  if (needsPassword || !text.startsWith('%PDF') || !text.endsWith('%%EOF')) {
    fs.rmSync(place)
    throw new PdfError(needsPassword ? 'NEEDS_PASSWORD' : 'DAMAGED', 'it does not open')
  }
  const id = `pdf-${++made}`
  openFiles.set(id, place)
  const pages = Number(/(\d+) pages/.exec(text)?.[1])
  return { id, pages: Array.from({ length: pages }, () => sizeIn(Buffer.from(text, 'latin1'))) }
}

async function draw(id: string, page: number, width: number) {
  await new Promise(setImmediate)
  if (!openFiles.has(id)) throw new PdfError('CLOSED', 'closed')
  const height = Math.round((width * 842) / 595)
  return { width, height, jpeg: new Uint8Array(photo(width, height)) }
}

async function close(id: string): Promise<void> {
  await new Promise(setImmediate)
  const place = openFiles.get(id)
  if (place) fs.rmSync(place, { force: true })
  openFiles.delete(id)
}

interface Mocks {
  shrinkImage: unknown
  openPdf: unknown
  drawPage: unknown
  closePdf: unknown
}

/** Has the mocks do with these papers what a phone does. */
export function workWithPapers({ shrinkImage, openPdf, drawPage, closePdf }: Mocks): void {
  openFiles.clear()
  ;(shrinkImage as jest.Mock).mockReset().mockImplementation(shrink)
  ;(openPdf as jest.Mock).mockReset().mockImplementation(open)
  ;(drawPage as jest.Mock).mockReset().mockImplementation(draw)
  ;(closePdf as jest.Mock).mockReset().mockImplementation(close)
}

/** The size in what is read back: `data:image/jpeg;base64,…` of a photo here says how large it is. */
export function sizeOfAddress(address: string | undefined): { width: number; height: number } {
  return sizeIn(Buffer.from(address?.split(',')[1] ?? '', 'base64'))
}
