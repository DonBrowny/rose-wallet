import type { ExpenseWithReceipts, KeptReceipt, ReceiptImage, ReceiptPage, ReceiptPaper } from '@/types/receipt'
import { Image, type ImageRequireSource } from 'react-native'

/**
 * Receipts for the stories: papers of a shop that is not there, drawn by `pnpm receipt-papers`. They are in this folder
 * because Metro cannot see it in a release build (metro.config.js), so no release can hold one.
 */
const uriOf = (source: ImageRequireSource) => Image.resolveAssetSource(source)?.uri ?? ''

const image = (width: number, height: number, source: ImageRequireSource): ReceiptImage => ({
  uri: uriOf(source),
  width,
  height,
})

const ADDED = new Date(2026, 11, 12, 19, 5)

interface StoryPaper {
  receipt: KeptReceipt
  paper: ReceiptPaper
}

function photo(id: number, small: ReceiptImage, page: ReceiptImage): StoryPaper {
  return { receipt: { id, kind: 'photo', image: small, addedAt: ADDED }, paper: { status: 'ready', pages: [page] } }
}

function pdf(id: number, small: ReceiptImage, pages: ReceiptPage[]): StoryPaper {
  return { receipt: { id, kind: 'pdf', image: small, addedAt: ADDED }, paper: { status: 'ready', pages } }
}

const INVOICE_1 = image(1188, 1680, require('./papers/invoice-1.jpg'))
const INVOICE_2 = image(1188, 1680, require('./papers/invoice-2.jpg'))
const MANUAL = image(1188, 1680, require('./papers/manual.jpg'))
const WIDE = image(1188, 396, require('./papers/wide-ticket.jpg'))
const WIDE_SMALL = image(792, 264, require('./papers/wide-ticket-small.jpg'))

/** A shop's bill. */
export const FRONT = photo(
  1,
  image(198, 264, require('./papers/bill-front-small.jpg')),
  image(1188, 1584, require('./papers/bill-front.jpg'))
)
/** An invoice of two pages. */
export const INVOICE = pdf(2, image(198, 280, require('./papers/invoice-1-small.jpg')), [INVOICE_1, INVOICE_2])
export const WARRANTY = photo(
  3,
  image(198, 264, require('./papers/warranty-card-small.jpg')),
  image(1188, 1584, require('./papers/warranty-card.jpg'))
)
/** The back of the bill. */
export const BACK = photo(
  4,
  image(198, 264, require('./papers/bill-back-small.jpg')),
  image(1188, 1584, require('./papers/bill-back.jpg'))
)
/** A PDF of forty pages. */
export const MANUAL_40 = pdf(
  5,
  image(198, 280, require('./papers/manual-small.jpg')),
  Array.from({ length: 40 }, () => MANUAL)
)
/** Six times as high as it is wide. */
export const LONG_BILL = photo(
  6,
  image(198, 1188, require('./papers/long-bill-small.jpg')),
  image(594, 3564, require('./papers/long-bill.jpg'))
)
/** Three times as wide as it is high. */
export const WIDE_TICKET = photo(7, WIDE_SMALL, WIDE)
/** Two such pages, which are on the table together. */
export const WIDE_TICKETS = pdf(8, WIDE_SMALL, [WIDE, WIDE])

/** The three of screens 88 and 92 to 95. */
export const THREE_RECEIPTS = [FRONT, INVOICE, WARRANTY].map(({ receipt }) => receipt)
/** The five of screen 90. */
export const FIVE_RECEIPTS = [FRONT, BACK, INVOICE, WARRANTY, MANUAL_40].map(({ receipt }) => receipt)

const SHOPPING = { categoryName: 'Shopping', categoryIcon: 'shopping-bag', categoryColorSlot: 4 }
const HEALTH = { categoryName: 'Health', categoryIcon: 'heart-pulse', categoryColorSlot: 5 }

/** The expenses of screen 99. */
export const RECEIPT_EXPENSES: ExpenseWithReceipts[] = [
  {
    ...SHOPPING,
    id: 11,
    merchantName: 'Kaveri Electronics',
    amount: 5539,
    source: 'sms',
    occurredAt: new Date(2026, 11, 12, 18, 42),
    receiptCount: 3,
  },
  {
    ...HEALTH,
    id: 12,
    merchantName: 'Sanjeevani Pharmacy',
    amount: 1280,
    source: 'manual',
    occurredAt: new Date(2026, 11, 8, 11, 15),
    receiptCount: 1,
  },
  {
    id: 13,
    categoryName: 'Rent & home',
    categoryIcon: 'house',
    categoryColorSlot: 7,
    merchantName: 'Nilgiri Home',
    amount: 18499,
    source: 'statement',
    occurredAt: new Date(2026, 8, 21),
    receiptCount: 2,
  },
  {
    ...HEALTH,
    id: 14,
    merchantName: 'Lakshmi Opticals',
    amount: 6200,
    source: 'manual',
    occurredAt: new Date(2026, 2, 3, 16, 30),
    receiptCount: 1,
  },
  {
    ...SHOPPING,
    id: 15,
    merchantName: 'Kaveri Electronics',
    amount: 45990,
    source: 'sms',
    occurredAt: new Date(2025, 10, 16, 13, 5),
    receiptCount: 2,
  },
]
