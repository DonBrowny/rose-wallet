import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { merchantKeyFromName } from './merchant-key-from-name'

const UNKNOWN_KEY = merchantKeyFromName(UNKNOWN_MERCHANT)

/** False for "Unknown": spends without a merchant have nothing in common, so nothing may be found by it. */
export function isMerchantKey(key: string): boolean {
  return key !== '' && key !== UNKNOWN_KEY
}

/**
 * The key a clean merchant name is looked up by, whatever it was read from, or null when it names no merchant. A name
 * with no letters a to z or short numbers ("चाय वाला") is its own key.
 */
export function merchantLookupKey(name: string): string | null {
  const key = merchantKeyFromName(name) || name.trim().toLowerCase()
  return isMerchantKey(key) ? key : null
}
