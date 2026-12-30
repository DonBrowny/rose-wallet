/** Of a page in points (1/72 inch), as it is shown: a page that is stored on its side is upright here. */
export interface PageSize {
  width: number
  height: number
}

/** A PDF that is open. Give it to closePdf() when nothing draws from it any more. */
export interface OpenPdf {
  id: string
  /** The size of each page, in their order. Never empty, and no size is 0. */
  pages: PageSize[]
}

/** The picture of one page, in memory only. */
export interface DrawnPage {
  /** In pixels. */
  width: number
  height: number
  jpeg: Uint8Array
}

/**
 * NEEDS_PASSWORD: it can't be opened without one. DAMAGED: no PDF, one that is damaged or cut short, one with a page
 * that can't be read, or one with no pages. NO_SUCH_PAGE: the PDF is open and has no such page. CLOSED: it was closed,
 * also while the page waited for its turn. READ_FAILED: everything else, as a file that is gone, too little memory, or
 * more than 2,000 pages.
 */
export type PdfErrorCode = 'NEEDS_PASSWORD' | 'DAMAGED' | 'NO_SUCH_PAGE' | 'CLOSED' | 'READ_FAILED'
