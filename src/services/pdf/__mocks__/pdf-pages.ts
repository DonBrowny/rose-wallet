// For a spec of code that shows a PDF: jest.mock('@/services/pdf/pdf-pages') uses this file. A PDF of two pages, until
// the spec says something else.
import type { DrawnPage, OpenPdf } from '@/types/pdf'

export const isAvailable = jest.fn<boolean, []>(() => true)

export const openPdf = jest.fn<Promise<OpenPdf>, [path: string]>(async () => ({
  id: 'pdf-1',
  pages: [
    { width: 595, height: 842 },
    { width: 595, height: 842 },
  ],
}))

export const drawPage = jest.fn<Promise<DrawnPage>, [id: string, page: number, width: number]>(
  async (_, page, width) => ({
    width,
    height: Math.floor((width * 842) / 595),
    jpeg: Uint8Array.of(0xff, 0xd8, page),
  })
)

export const closePdf = jest.fn<Promise<void>, [id: string]>(async () => {})

export const { sharpWidth, pageAddress } =
  jest.requireActual<typeof import('@/services/pdf/pdf-pages')>('@/services/pdf/pdf-pages')
