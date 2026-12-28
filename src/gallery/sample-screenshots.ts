import type { ImageBox } from '@/types/read-image'
import type { ReadScreenshot, ScreenshotReading } from '@/types/screenshot'
import { Image, type ImageRequireSource } from 'react-native'

/**
 * Payment screenshots for the stories, with where each value is in them. The receipts are drawn, not taken from an app:
 * made-up payments as plain text, with no logo. They are in this folder because Metro cannot see it in a release build
 * (metro.config.js), so no release can hold one.
 */
const IMAGE = { width: 1080, height: 1680 }
const CROP: ImageBox = { x: 30, y: 84, width: 1020, height: 470 }

// The words of the receipts that say who was paid with one line above the amount, and what became of the payment.
const COFFEE: ImageBox = { x: 375, y: 114, width: 398, height: 59 }
const AMOUNT: ImageBox = { x: 413, y: 235, width: 253, height: 105 }

const COFFEE_READ: ScreenshotReading = {
  merchant: 'Blue Tokai Coffee',
  amount: 480,
  date: new Date(2026, 11, 28, 9, 12),
}

const receipt = (source: ImageRequireSource) => ({ ...IMAGE, uri: Image.resolveAssetSource(source)?.uri ?? '' })

export const COFFEE_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/coffee.png')),
  crop: CROP,
  marks: { merchant: COFFEE, amount: AMOUNT },
  reading: COFFEE_READ,
}

export const PROVISIONS_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/provisions.png')),
  crop: CROP,
  marks: {
    merchant: { x: 244, y: 114, width: 661, height: 59 },
    amount: { x: 366, y: 235, width: 348, height: 105 },
  },
  reading: { merchant: 'Shree Balaji Provision Stores', amount: 1245, date: new Date(2026, 11, 27, 19, 40) },
}

/** The amount cannot be read. */
export const SMUDGED_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/smudged.png')),
  crop: CROP,
  marks: { merchant: COFFEE },
  reading: { ...COFFEE_READ, amount: null },
}

/** A receipt of an app in its dark theme: light words on near-black. */
export const NIGHT_SHOT: ReadScreenshot = { ...COFFEE_SHOT, image: receipt(require('./receipts/night.png')) }

/** One with a green header over near-black: the amount is on the green, the merchant under it. */
export const GREEN_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/green.png')),
  crop: { x: 0, y: 60, width: 1080, height: 520 },
  marks: {
    merchant: { x: 84, y: 486, width: 306, height: 59 },
    amount: { x: 345, y: 167, width: 390, height: 105 },
  },
  reading: { merchant: 'Sunrise Dairy', amount: 325, date: new Date(2026, 11, 28, 9, 12) },
}

/** Payments that are no expense: only the words that say so are marked. */
export const FAILED_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/failed.png')),
  crop: CROP,
  marks: { status: { x: 479, y: 397, width: 123, height: 52 } },
  reading: { ...COFFEE_READ, status: 'Failed' },
}

export const PENDING_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/pending.png')),
  crop: CROP,
  marks: { status: { x: 457, y: 397, width: 165, height: 52 } },
  reading: { ...COFFEE_READ, status: 'Pending' },
}

export const RECEIVED_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/received.png')),
  crop: CROP,
  marks: { status: { x: 446, y: 397, width: 188, height: 52 } },
  reading: { ...COFFEE_READ, merchant: 'Anjali Rao', status: 'Received' },
}

/** A merchant of two lines, and an amount in lakhs with paise. */
export const LONG_SHOT: ReadScreenshot = {
  image: receipt(require('./receipts/long.png')),
  crop: { ...CROP, height: 545 },
  marks: {
    merchant: { x: 162, y: 114, width: 825, height: 131 },
    amount: { x: 217, y: 307, width: 647, height: 105 },
  },
  reading: {
    merchant: 'Sri Lakshmi Venkateswara Provision Stores and General Merchants',
    amount: 111111.5,
    date: new Date(2026, 11, 27, 19, 40),
  },
}
