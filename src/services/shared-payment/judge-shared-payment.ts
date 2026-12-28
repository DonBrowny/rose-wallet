import type { AppDb } from '@/services/database/app-db'
import { getSmsLeftToUser, getUnmatchedSms } from '@/services/database/sms-messages-repository'
import { readText } from '@/services/image-reader/image-reader'
import { toSms } from '@/services/sms-parsing/addable-spends'
import { spendsIn } from '@/services/sms-parsing/review-queue'
import { SmsSyncService } from '@/services/sms-parsing/sms-sync-service'
import { findSureSpends, type SureSpend } from '@/services/transaction-ingest/find-sure-spends'
import type { SmsTransaction } from '@/services/transaction-ingest/save-sms-transaction'
import { hasPossibleDuplicate } from '@/services/transaction-ingest/without-possible-duplicates'
import type { ReadPayment } from '@/types/read-payment'
import type { ScreenshotImage } from '@/types/screenshot'
import type { RecordedPayment, SharedPayment } from '@/types/shared-payment'
import { readPayment } from '@/utils/screenshot/read-payment'
import { sharedPaymentStep, type SharedPaymentStep } from '@/utils/screenshot/shared-payment-step'
import { findRecorded, isSameRecorded, sharedPaymentRow } from './find-recorded'

/** An image with the payment found in it. */
export interface PaymentImage {
  image: ScreenshotImage
  payment: ReadPayment
}

/** Reads a shared image. `null`: there is no payment in it. */
export async function readSharedImage(uri: string, now: Date): Promise<PaymentImage | 'unreadable' | null> {
  try {
    const read = await readText(uri)
    const payment = readPayment(read, now)
    return payment && { image: { uri, width: read.width, height: read.height }, payment }
  } catch (error) {
    console.warn('A shared image could not be read', error)
    return 'unreadable'
  }
}

/** The payment as it is saved, with an amount: a date that was not read is today's. */
export function asSharedPayment(payment: ReadPayment, amount: number, now: Date): SharedPayment {
  const { merchant, date, reference, bank, account } = payment
  return { amount, occurredAt: date ?? now, merchantName: merchant ?? '', reference, bank, account }
}

export interface Judgement {
  step: SharedPaymentStep
  recorded: RecordedPayment | null
  /** The merchant and the category Rose is sure of. */
  sure: SureSpend | null
  /** The category to start from when the user is asked. */
  guessId: number | null
}

export interface JudgeOptions {
  typedAmount?: number
  /** The expense that the user said this payment is not. An answer about another one counts for nothing. */
  answered?: RecordedPayment | null
}

/** What to do with a payment (sharedPaymentStep), looked up in what Rose has now. It writes nothing. */
export async function judgeSharedPayment(
  db: AppDb,
  payment: ReadPayment,
  now: Date,
  { typedAmount, answered = null }: JudgeOptions = {}
): Promise<Judgement> {
  const amount = typedAmount ?? payment.amount
  const shared = asSharedPayment(payment, amount ?? 0, now)
  const [{ sure, guessId }] = await findSureSpends(db, [{ merchantRaw: shared.merchantName, amount: shared.amount }])
  const found = amount === null ? null : await findRecorded(db, shared)
  const recorded = isSameRecorded(found, answered) ? null : found

  const facts = { payment, typedAmount, recorded }
  const hasPlace =
    sure !== null &&
    // The messages are read only when it matters.
    sharedPaymentStep({ ...facts, hasPlace: true }).kind === 'added' &&
    !(await hasPossibleDuplicate(db, sharedPaymentRow(shared), sure, await undecidedMessages(db), answered?.id))
  return { step: sharedPaymentStep({ ...facts, hasPlace }), recorded, sure, guessId }
}

/** The spends of the messages that wait for review, and of those whose expense the user took back or skipped. */
async function undecidedMessages(db: AppDb): Promise<SmsTransaction[]> {
  const messages = [...(await getUnmatchedSms()), ...(await getSmsLeftToUser(db))]
  return spendsIn(await SmsSyncService.triageStored(messages)).map(toSms)
}
