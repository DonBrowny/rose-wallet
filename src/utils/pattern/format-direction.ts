import type { TransactionType } from '@/db/schema'
import { isTransactionCandidate } from './is-transaction-candidate'
import { AMT_PLACEHOLDER, MERCHANT_PLACEHOLDER } from './placeholders'

/** What stands in a template's places when its direction is asked: an amount and a name that say nothing. */
const SAMPLE_AMOUNT = '480.00'
const SAMPLE_NAME = 'SHOP'

/**
 * The direction of a message format: what `isTransactionCandidate()` says of its extraction template, with an amount
 * and a name in the placeholders. Null when it says nothing: then the format keeps the direction it has.
 */
export function formatDirection(extractionTemplate: string): TransactionType | null {
  return isTransactionCandidate(
    extractionTemplate.replaceAll(AMT_PLACEHOLDER, SAMPLE_AMOUNT).replaceAll(MERCHANT_PLACEHOLDER, SAMPLE_NAME)
  )
}
