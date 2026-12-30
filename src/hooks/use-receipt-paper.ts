import { getDrizzleDb } from '@/services/database/db'
import { closePdf, drawPage, pageAddress, sharpWidth } from '@/services/pdf/pdf-pages'
import { fetchReceiptPhoto, openReceiptPdf } from '@/services/receipts/receipts'
import type { OpenPdf } from '@/types/pdf'
import type { KeptReceipt, ReceiptPage, ReceiptPaper } from '@/types/receipt'
import type { PagesInView } from '@/utils/receipt/paper-place'
import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions } from 'react-native'

type ShownReceipt = Pick<KeptReceipt, 'id' | 'kind'>

/** One receipt, open from start() to close(). It tells what lies on the table each time that changes. */
interface OpenPaper {
  showPages: (pages: PagesInView) => void
  close: () => void
}

/** Decrypted in memory: no plain copy is written. */
function openPhoto(id: number, onPaper: (paper: ReceiptPaper) => void): OpenPaper {
  let isClosed = false
  fetchReceiptPhoto(getDrizzleDb(), id).then(
    (photo) => {
      if (!isClosed) onPaper({ status: 'ready', pages: [photo] })
    },
    (error) => {
      console.warn('A receipt could not be opened', error)
      if (!isClosed) onPaper({ status: 'failed' })
    }
  )
  return {
    showPages: () => {},
    close: () => {
      isClosed = true
    },
  }
}

/**
 * The pages in view are drawn, then the next one, and the others are dropped: 40 pages would fill the phone's memory. The
 * page before them stays when it was drawn. Its plain copy is on the phone until close().
 */
function openPages(id: number, width: number, onPaper: (paper: ReceiptPaper) => void): OpenPaper {
  let isClosed = false
  let isDrawing = false
  let pdf: OpenPdf | null = null
  let pages: ReceiptPage[] = []
  let inView: PagesInView = { first: 0, last: 0, current: 0 }

  function show(next: ReceiptPage[]) {
    pages = next
    onPaper({ status: 'ready', pages })
  }

  function fail(error: unknown) {
    if (isClosed) return
    console.warn('A receipt could not be opened or drawn', error)
    close()
    onPaper({ status: 'failed' })
  }

  /** One at a time, and what is in view at that moment: a fling passes many pages that nobody looks at. */
  async function draw() {
    if (isDrawing || !pdf) return
    isDrawing = true
    try {
      for (let page = nextToDraw(); page !== undefined && !isClosed; page = nextToDraw()) {
        const uri = pageAddress(await drawPage(pdf.id, page, width))
        if (isClosed) return
        show(pages.map((other, index) => (index === page ? { ...other, uri } : other)))
      }
    } catch (error) {
      fail(error)
    } finally {
      isDrawing = false
    }
  }

  function nextToDraw(): number | undefined {
    for (let page = inView.first; page <= Math.min(inView.last + 1, pages.length - 1); page++) {
      if (!pages[page].uri) return page
    }
    return undefined
  }

  function close() {
    if (isClosed) return
    isClosed = true
    if (pdf) closePdf(pdf.id).catch((error) => console.warn('A receipt could not be closed', error))
  }

  openReceiptPdf(getDrizzleDb(), id).then((opened) => {
    pdf = opened
    if (isClosed) {
      // The screen has closed meanwhile, and could not close this one yet.
      return closePdf(opened.id).catch((error) => console.warn('A receipt could not be closed', error))
    }
    show(opened.pages)
    return draw()
  }, fail)

  return {
    showPages(next) {
      inView = next
      const isKept = (index: number) => index >= next.first - 1 && index <= next.last + 1
      if (pages.some(({ uri }, index) => uri && !isKept(index))) {
        show(
          pages.map((page, index) => (page.uri && !isKept(index) ? { width: page.width, height: page.height } : page))
        )
      }
      void draw()
    },
    close,
  }
}

/**
 * What lies on the table of an opened receipt: the whole photo, or the pages of a PDF, drawn as they come into view. It is
 * in memory only while the screen is open and shows this one. `retry` reads it again.
 */
export function useReceiptPaper(receipt: ShownReceipt | undefined) {
  const { width } = useWindowDimensions()
  const [attempt, setAttempt] = useState(0)
  const key = receipt && `${receipt.id}-${attempt}`
  const [shown, setShown] = useState<{ key?: string; paper: ReceiptPaper }>({ paper: { status: 'loading' } })
  const open = useRef<OpenPaper | null>(null)
  const id = receipt?.id
  const kind = receipt?.kind

  useEffect(() => {
    if (id === undefined) return
    const onPaper = (paper: ReceiptPaper) => setShown({ key, paper })
    const opened = kind === 'pdf' ? openPages(id, sharpWidth(width), onPaper) : openPhoto(id, onPaper)
    open.current = opened
    return () => {
      open.current = null
      opened.close()
      // The paper just left would else stay in memory beside the next one.
      setShown({ paper: { status: 'loading' } })
    }
  }, [key, id, kind, width])

  return {
    paper: shown.key === key ? shown.paper : ({ status: 'loading' } satisfies ReceiptPaper),
    showPages: (pages: PagesInView) => open.current?.showPages(pages),
    retry: () => setAttempt((count) => count + 1),
  }
}
