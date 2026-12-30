import { PdfError } from '@/services/pdf/pdf-error'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { phoneFiles, phonePath, resetPhone } from '@/test-utils/phone-files'
import * as DocumentPicker from 'expo-document-picker'
import * as fs from 'fs'
import {
  closeWhileDrawing,
  drawAll,
  drawMarked,
  drawTwoAtOnce,
  errorCode,
  MARKED_WIDTH,
  openPicked,
  pageMark,
} from './draw-pdf'

jest.mock('@/services/pdf/pdf-pages')
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)

const page = { width: 595, height: 842 }
const PDF = { id: 'pdf-1', pages: [page, page, page] }

beforeEach(() => {
  resetPhone()
  jest.clearAllMocks()
})

it('opens a plain copy of the picked file, in the folder of copies', async () => {
  fs.writeFileSync(phonePath('files', 'chosen.pdf'), '%PDF')
  const uri = `file://${phonePath('files', 'chosen.pdf')}`
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri, name: 'chosen.pdf', lastModified: 0 }],
  })

  expect(await openPicked()).toMatchObject({ pdf: { id: 'pdf-1' }, ms: expect.any(Number) })

  const [path] = jest.mocked(openPdf).mock.calls[0]
  expect(path).toMatch(/\/no_backup\/receipt-copies\/\d+\.pdf$/)
  expect(fs.readFileSync(path.replace('file://', ''), 'utf8')).toBe('%PDF')
})

it('opens nothing when none was picked', async () => {
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: true, assets: null })
  expect(await openPicked()).toBeNull()
  expect(openPdf).not.toHaveBeenCalled()
})

it('keeps the marked picture, where it can be recorded', async () => {
  const { jpeg } = await drawMarked(PDF)

  expect(drawPage).toHaveBeenCalledWith('pdf-1', 0, MARKED_WIDTH)
  expect(phoneFiles()).toEqual(['files/draw-pdf/page.jpg'])
  expect(pageMark(fs.readFileSync(phonePath('files', 'draw-pdf', 'page.jpg')))).toBe(pageMark(jpeg))
})

it('marks two pictures apart when one byte differs', () => {
  const jpeg = Uint8Array.from({ length: 1000 }, (_, index) => index)
  expect(pageMark(jpeg)).toBe(pageMark(jpeg.slice()))
  for (const place of [0, 500, 999]) {
    const other = jpeg.slice()
    other[place] ^= 0x80
    expect(pageMark(other)).not.toBe(pageMark(jpeg))
  }
})

it('asks for two pages at once, and for every page', async () => {
  const marks = (await drawTwoAtOnce(PDF)).split(' and ')
  expect(marks).toHaveLength(2)
  expect(marks[0]).not.toBe(marks[1])

  jest.mocked(drawPage).mockClear()
  expect(await drawAll(PDF, 2160)).toBe(3)
  expect(jest.mocked(drawPage).mock.calls).toEqual([0, 1, 2].map((number) => ['pdf-1', number, 2160]))
})

it('counts the pages that were drawn and those that were not, when the PDF is closed under them', async () => {
  let isClosed = false
  jest.mocked(closePdf).mockImplementationOnce(async () => void (isClosed = true))
  jest.mocked(drawPage).mockImplementation(async (_, number) => {
    if (number === 0) return { width: 1, height: 1, jpeg: new Uint8Array() }
    while (!isClosed) await new Promise((resolve) => setTimeout(resolve, 10))
    throw new PdfError('CLOSED', 'closed')
  })

  expect(await closeWhileDrawing(PDF, 2160)).toBe('Drawn 1, closed 2, other 0')
})

it('names a PdfError, and throws any other', () => {
  expect(errorCode(new PdfError('DAMAGED', 'x'))).toBe('DAMAGED')
  expect(() => errorCode(new TypeError('a bug'))).toThrow('a bug')
})
