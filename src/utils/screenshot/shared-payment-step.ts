import type { ReadPayment } from '@/types/read-payment'
import type { RecordedPayment } from '@/types/shared-payment'

/** Why there is nothing to add. `unreadable`: the image itself could not be read. */
export type NothingReason = 'unreadable' | 'no-payment' | 'failed' | 'pending' | 'received'

export interface SharedPaymentFacts {
  payment: Pick<ReadPayment, 'status' | 'direction' | 'amount' | 'doubts'> | 'unreadable' | null
  /** What the user typed where no amount could be read. */
  typedAmount?: number
  /** What it is, or may be, in Rose (findRecorded), without the one the user said it is not. */
  recorded: Pick<RecordedPayment, 'kind'> | null
  /** Rose knows the merchant by its whole name and its category, and nothing else may be this payment. */
  hasPlace: boolean
}

/** What the sheet does next with a shared screenshot, by the names of its states. */
export type SharedPaymentStep =
  | { kind: 'nothing-to-add'; reason: NothingReason }
  | { kind: 'already-in-rose' | 'no-amount' | 'already-recorded' | 'added' | 'check' }

/**
 * The first that applies. Rose adds by itself as a scan of messages does; in place of a message format the user approved,
 * it has to be sure of all it read in the receipt. An amount the user typed is no doubt any more.
 */
export function sharedPaymentStep(facts: SharedPaymentFacts): SharedPaymentStep {
  const { payment, typedAmount, recorded, hasPlace } = facts
  if (payment === 'unreadable') return { kind: 'nothing-to-add', reason: 'unreadable' }
  if (payment === null) return { kind: 'nothing-to-add', reason: 'no-payment' }

  const { status, direction, doubts } = payment
  if (status === 'failed' || status === 'pending') return { kind: 'nothing-to-add', reason: status }
  if (direction === 'received') return { kind: 'nothing-to-add', reason: 'received' }

  const isTyped = typedAmount !== undefined
  // Only an amount can be compared with what is recorded, so this one comes before the matches.
  if (payment.amount === null && !isTyped) return { kind: 'no-amount' }
  if (recorded) return { kind: recorded.kind === 'same' ? 'already-in-rose' : 'already-recorded' }

  const isSure = doubts.every((doubt) => isTyped && doubt === 'amount')
  return { kind: isSure && hasPlace ? 'added' : 'check' }
}
