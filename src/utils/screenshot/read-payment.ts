import type { ScreenshotApp } from '@/db/schema'
import type { ImageLine, ReadImage } from '@/types/read-image'
import type { PaymentDoubt, ReadPayment } from '@/types/read-payment'
import type { ScreenshotMarks } from '@/types/screenshot'
import { findAccount } from './find-account'
import { findAmount, type FoundAmount } from './find-amount'
import { findDate } from './find-date'
import { findParty } from './find-party'
import { findReference } from './find-reference'
import { findStatus } from './find-status'
import { hasUnknownLine } from './has-unknown-line'
import { cropAround, markOf } from './mark-places'
import { lineBelow, phraseOf } from './receipt-text'

const GOOGLE_PAY = [/^google pay$/, /^google transaction id$/]
const BHIM = [/^bhim\b.*\bpayments app$/, /^banking name$/]
const OTHER_APPS = /^(phonepe|paytm|cred|amazon pay|whatsapp|super\.?money|navi)$/

/** The phone's clock at the top of its own screenshot. The image an app shares has none. */
const CLOCK = /^\d{1,2}:\d{2}\b/
const TOP = 0.05

const STATUS_WORDS = { completed: null, failed: 'Failed', pending: 'Pending', received: 'Received' }

/** What the user wrote says nothing about the payment. */
const REMARKS = /^remarks?\b/i

/** The remark and its label. A remark can look like a label ("Received from Asha"), so only the room under it ends it. */
function notesIn(lines: readonly ImageLine[]): Set<ImageLine> {
  const notes = new Set<ImageLine>()
  for (const label of lines.filter((line) => REMARKS.test(line.text))) {
    for (let line: ImageLine | undefined = label; line && !notes.has(line); line = lineBelow(line, lines))
      notes.add(line)
  }
  return notes
}

/** The app, and whether the image is the one its Share makes: that one has the app's name and its labels. */
function findApp({ lines, height }: ReadImage): { app: ScreenshotApp; isShared: boolean } {
  const phrases = lines.map(phraseOf)
  const count = (signs: RegExp[]) => signs.filter((sign) => phrases.some((phrase) => sign.test(phrase))).length
  const isOther = phrases.some((phrase) => OTHER_APPS.test(phrase))
  const signs: Record<Exclude<ScreenshotApp, 'unknown'>, number> = { gpay: count(GOOGLE_PAY), bhim: count(BHIM) }
  const hasClock = lines.some((line) => line.box.y < TOP * height && CLOCK.test(line.text))
  if (isOther || (signs.gpay > 0 && signs.bhim > 0)) return { app: 'unknown', isShared: false }
  if (signs.gpay > 0) return { app: 'gpay', isShared: signs.gpay === GOOGLE_PAY.length && !hasClock }
  if (signs.bhim > 0) return { app: 'bhim', isShared: signs.bhim === BHIM.length && !hasClock }
  return { app: 'unknown', isShared: false }
}

/**
 * BHIM always writes the paise: without them the point was not read, and the amount is a hundred times too much. No
 * sample shows how Google Pay writes them.
 */
function isCertainIn(app: ScreenshotApp, amount: FoundAmount | null): boolean {
  return amount !== null && amount.isCertain && amount.hasPaise === (app === 'bhim')
}

/**
 * The payment in the text of an image, or null when there is none in it. It goes by the labels of the receipt, so other
 * apps can be read too. It gives what it found, also when it is not sure.
 *
 * Rose is sure only of what an app shares itself that has samples (Google Pay and BHIM), with everything read, for a
 * payment that is completed and that the user made. A wrong amount must never be sure: see `readDigits()`.
 */
export function readPayment(image: ReadImage, now: Date): ReadPayment | null {
  const notes = notesIn(image.lines)
  const lines = image.lines.filter((line) => !notes.has(line))

  const { app, isShared } = findApp({ ...image, lines })
  const amount = findAmount({ ...image, lines }, app)
  const status = findStatus(lines)
  const end = Math.min(amount?.text.lines[0].box.y ?? Infinity, status?.text.lines[0].box.y ?? Infinity)
  const { merchant, isMerchantCertain, direction, isDirectionCertain, received } = findParty(lines, end)
  const date = findDate(lines, now)
  const reference = findReference(lines)
  const { bank, account, lines: accountLines } = findAccount(lines, direction)
  const known = [amount?.text.lines, status?.lines, date?.lines, accountLines].flatMap((each) => each ?? [])

  // A word such as "Completed" or an amount alone can be in any picture.
  const isPayment = status
    ? [amount, merchant, date, reference].filter(Boolean).length >= 2
    : reference !== null && (amount !== null || merchant !== null)
  if (!isPayment) return null

  const unfinished = status && status.status !== 'completed' ? status : null
  const whyNoExpense = unfinished?.text ?? received
  const marks: ScreenshotMarks = {}
  if (merchant) marks.merchant = markOf(merchant, image)
  if (amount) marks.amount = markOf(amount.text, image)
  if (whyNoExpense) marks.status = markOf(whyNoExpense, image)

  const isUnsure: Record<PaymentDoubt, boolean> = {
    app: app === 'unknown',
    layout: !isShared,
    amount: !isCertainIn(app, amount),
    merchant: !merchant || !isMerchantCertain,
    date: !date?.isCertain,
    status: status?.status !== 'completed' || !status.isCertain || hasUnknownLine(lines, app, known),
    direction: direction !== 'paid' || !isDirectionCertain,
  }
  const doubts = (Object.keys(isUnsure) as PaymentDoubt[]).filter((doubt) => isUnsure[doubt])

  return {
    app,
    amount: amount?.value ?? null,
    merchant: merchant?.text ?? null,
    date: date?.date ?? null,
    status: status?.status ?? null,
    direction,
    reference,
    bank,
    account,
    marks,
    crop: cropAround(Object.values(marks), image),
    reading: {
      merchant: merchant?.text ?? null,
      amount: amount?.value ?? null,
      date: date?.date ?? null,
      // Not the words of the image: a sentence can hold an amount whose sign was read as a digit.
      status: whyNoExpense ? STATUS_WORDS[unfinished?.status ?? 'received'] : null,
    },
    doubts,
    isSure: doubts.length === 0,
  }
}
