import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { extractWithTemplate } from './extract-with-template'
import { isCompletedSpend } from './is-transaction-candidate'
import { MERCHANT_PLACEHOLDER } from './placeholders'
import { flatName, isSameName } from './same-name'

/** How many Adds that the format read right approve it (#282). */
export const RIGHT_ADDS_TO_APPROVE = 3

/** An expense the user added in the review from a message of the format, as it is now. */
export interface AddOfFormat {
  /** The message, decrypted. */
  body: string
  amount: number
  /** The expense's merchant: its own name, and the keys of its other names. None: the expense has no merchant. */
  merchant: { name: string; aliasKeys: readonly string[] } | null
  /**
   * The merchant Rose's first reading finds in the message (SMSDataExtractor), if any. The template's place for the
   * merchant may hold a city or another word that changes ("in MUMBAI"): the user keeping it proves nothing then.
   */
  firstMerchant?: string | null
}

/** How a format's template reads the message of an Add, against what the expense has now. */
export type AddReading = 'right' | 'wrong' | 'not counted'

/**
 * `right`: the template reads the expense's amount, to the paisa, and a merchant that is the expense's merchant by one
 * of its names. `wrong`: it reads another amount or another merchant, also a merchant when the expense has none: the
 * user corrected what Rose read, then or later. A message that is no completed spend, or that the template reads no
 * amount in, is not counted: the template may not be the one that read it (linking gives a message to the most alike).
 * Nor is one whose merchant, as the template reads it, is another name than Rose's first reading finds: the template's
 * place may stand on a city, and the user may have kept that.
 */
export function readAdd(template: string, { body, amount, merchant, firstMerchant }: AddOfFormat): AddReading {
  const read = extractWithTemplate(template, body)
  if (!read?.amount || !isCompletedSpend(body, read.merchantRaw)) return 'not counted'
  if (Math.round(read.amount * 100) !== Math.round(amount * 100)) return 'wrong'
  const name = read.merchantRaw?.trim() ?? ''
  if (!merchant) return name ? 'wrong' : 'right'
  if (!name) return 'wrong'
  if (firstMerchant?.trim() && !isAlike(name, firstMerchant)) return 'not counted'
  const key = merchantLookupKey(name)
  const isTheirs = isSameName(name, merchant.name) || (key !== null && merchant.aliasKeys.includes(key))
  return isTheirs ? 'right' : 'wrong'
}

/** The same name, or one inside the other: the first reading may take a word more or less ("DEMO CAFE HSR"). */
function isAlike(read: string, first: string): boolean {
  const [a, b] = [flatName(read), flatName(first)]
  return a === b || a.includes(b) || b.includes(a)
}

/**
 * Whether a format approves itself: its template has a place for the merchant, at least three Adds read right, and none
 * read wrong. The caller checks that nobody but Rose decided about it.
 */
export function approvesItself(template: string, adds: readonly AddOfFormat[]): boolean {
  if (!template.includes(MERCHANT_PLACEHOLDER)) return false
  const readings = adds.map((add) => readAdd(template, add))
  if (readings.includes('wrong')) return false
  return readings.filter((reading) => reading === 'right').length >= RIGHT_ADDS_TO_APPROVE
}
