import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { hasLongNumber, hasMaskedNumber, merchantKeyFromName } from './merchant-key-from-name'
import { UPI_HANDLE } from './merchant-key-from-narration'

const UNKNOWN_KEY = merchantKeyFromName(UNKNOWN_MERCHANT)

// Letters that merchantKeyFromName drops: every script but a to z, without the punctuation and symbols between them.
const OTHER_LETTER = /[\u00c0-\u1fff\u2c00-\ud7ff\uf900-\ufaff]/

/** False for "Unknown": spends without a merchant have nothing in common, so nothing may be found by it. */
export function isMerchantKey(key: string): boolean {
  return key !== '' && key !== UNKNOWN_KEY
}

/** merchantKeyFromName would drop what tells this name from another: a masked number, other letters, or most of it. */
function losesIdentity(name: string, key: string): boolean {
  const length = (text: string) => text.replace(/[^a-z0-9]/gi, '').length
  return hasMaskedNumber(name) || OTHER_LETTER.test(name) || length(key) * 2 < length(name)
}

function wholeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * The key a clean merchant name is looked up by, whatever it was read from, or null when it names no merchant. A key
 * finds its merchant without a question, so two payees must never share one: a UPI handle is its own key, as in
 * merchantKeyFromNarration, and so is a name that is mostly a number ("9876543210", "A/c XX1234") or has letters
 * other than a to z ("चाय SHOP"). A long number beside a name is dropped: "SWIGGY 12345" is Swiggy.
 */
export function merchantLookupKey(name: string): string | null {
  const whole = wholeName(name)
  const handle = whole.match(UPI_HANDLE)?.[0]
  if (handle) return handle

  const nameKey = merchantKeyFromName(whole)
  const key = losesIdentity(whole, nameKey) ? whole : nameKey
  return isMerchantKey(key) ? key : null
}

/**
 * The key leaves out something that may tell this payee from another: a long number ("Savings account 12345678"), or
 * the text around a UPI handle. Finding a merchant by it is then a good guess, not certain.
 */
export function isPartialKey(name: string): boolean {
  const whole = wholeName(name)
  return merchantLookupKey(name) !== whole && (hasLongNumber(whole) || UPI_HANDLE.test(whole))
}
