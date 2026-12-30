import { closePdf, drawPage, sharpWidth } from '@/services/pdf/pdf-pages'
import { openReceiptPdf } from '@/services/receipts/receipts'
import { settle } from '@/test-utils/settle'
import type { DrawnPage } from '@/types/pdf'
import type { ReceiptPaper } from '@/types/receipt'
import { act, renderHook } from '@testing-library/react-native'
import { useReceiptPaper } from './use-receipt-paper'

// A photo, and switching between receipts, are in receipt-screen.spec.tsx.
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/receipts', () => ({ openReceiptPdf: jest.fn(), fetchReceiptPhoto: jest.fn() }))

const PAGES = 40
/** The pages that were asked for, in this order, and how to end the drawing of each. */
let asked: number[]
let finish: Record<number, (error?: Error) => void>

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  asked = []
  finish = {}
  jest.mocked(openReceiptPdf).mockResolvedValue({
    id: 'pdf-1',
    pages: Array.from({ length: PAGES }, () => ({ width: 595, height: 842 })),
  })
  jest.mocked(closePdf).mockResolvedValue()
  jest.mocked(drawPage).mockImplementation((_, page) => {
    asked.push(page)
    return new Promise((resolve, reject) => {
      finish[page] = (error) =>
        error ? reject(error) : resolve({ width: 1, height: 1, jpeg: new Uint8Array([page]) } satisfies DrawnPage)
    })
  })
})

/** The pages that have a picture now. */
const drawn = (paper: ReceiptPaper) =>
  paper.status === 'ready' ? paper.pages.flatMap(({ uri }, index) => (uri ? [index] : [])) : paper.status
const inView = (first: number, last = first) => ({ first, last, current: first })

async function openPdf() {
  const hook = await renderHook(() => useReceiptPaper({ id: 7, kind: 'pdf' }))
  await settle(2)
  return hook
}
async function end(page: number, error?: Error) {
  await act(async () => finish[page](error))
  await settle(2)
}

it('draws the pages in view, then the next one, one at a time', async () => {
  const { result } = await openPdf()
  expect(drawn(result.current.paper)).toEqual([])
  await act(() => result.current.showPages(inView(0, 1)))
  expect(asked).toEqual([0])
  expect(jest.mocked(drawPage).mock.calls[0][2]).toBe(sharpWidth(750))

  await end(0)
  await end(1)
  await end(2)
  expect(asked).toEqual([0, 1, 2])
  expect(drawn(result.current.paper)).toEqual([0, 1, 2])
})

it('draws only where a fling ends, and drops what is out of view', async () => {
  const { result } = await openPdf()
  for (const page of [1, 5, 12, 20]) await act(() => result.current.showPages(inView(page)))
  await end(0)
  // The first page was under way: it is not in view any more.
  await act(() => result.current.showPages(inView(20)))
  await end(20)
  await end(21)
  expect(asked).toEqual([0, 20, 21])
  expect(drawn(result.current.paper)).toEqual([20, 21])

  // The one before stays, so that a small move back shows no skeleton.
  await act(() => result.current.showPages(inView(21)))
  await end(22)
  expect(drawn(result.current.paper)).toEqual([20, 21, 22])
  await act(() => result.current.showPages(inView(22)))
  await end(23)
  expect(drawn(result.current.paper)).toEqual([21, 22, 23])
})

it('draws nothing after the last page', async () => {
  const { result } = await openPdf()
  await act(() => result.current.showPages(inView(PAGES - 1)))
  await end(0)
  await end(PAGES - 1)
  expect(asked).toEqual([0, PAGES - 1])
})

it('closes a PDF with a page that can’t be drawn, and opens it again on Try again', async () => {
  const { result } = await openPdf()
  await end(0, new Error('no memory'))
  expect(result.current.paper).toEqual({ status: 'failed' })
  expect(closePdf).toHaveBeenCalledTimes(1)

  await act(() => result.current.retry())
  await settle(2)
  expect(openReceiptPdf).toHaveBeenCalledTimes(2)
  await end(0)
  expect(drawn(result.current.paper)).toEqual([0])
})

it('closes it once with the screen, and is quiet about the page that was under way', async () => {
  const { unmount } = await openPdf()
  await unmount()
  await end(0, new Error('CLOSED'))

  expect(closePdf).toHaveBeenCalledTimes(1)
  expect(console.warn).not.toHaveBeenCalled()
})

it('says so when it can’t be opened', async () => {
  jest.mocked(openReceiptPdf).mockRejectedValueOnce(new Error('lost'))
  const { result } = await openPdf()
  expect(result.current.paper).toEqual({ status: 'failed' })
  expect(closePdf).not.toHaveBeenCalled()
})
