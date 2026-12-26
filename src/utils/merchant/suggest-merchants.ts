import { bigrams } from '@/utils/pattern/bigrams'
import { diceSimilarity } from '@/utils/pattern/dice-similarity'

/** The shorter key of a prefix match must be at least this long. */
export const MIN_PREFIX_LENGTH = 5
export const MIN_SIMILARITY = 0.8

export interface AliasCandidate {
  aliasKey: string
  merchantId: number
}

export interface MerchantSuggestion {
  merchantId: number
  /** The known alias that matched. */
  aliasKey: string
  /** Dice similarity between the two keys, 0..1. */
  score: number
  reason: 'prefix' | 'similar'
}

/**
 * What of a key is compared. Of a UPI handle, the part before "@": the bank after it says nothing about the payee. Null
 * for a phone number, an account or a QR code's id: one that is nearly another is still someone else.
 */
function comparedPart(key: string): string | null {
  const name = key.split('@')[0]
  const characters = name.replace(/[\s._*/-]/g, '').length
  const digits = name.replace(/\D/g, '').length
  return digits * 2 < characters ? name : null
}

function isPrefixMatch(a: string, b: string): boolean {
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a]
  return shorter.length >= MIN_PREFIX_LENGTH && longer.startsWith(shorter)
}

/**
 * Merchants a key with no alias probably belongs to. An alias matches when one key
 * starts with the other (statements cut names: "sunrise da" for "sunrise dairy") or
 * when their dice similarity is at least MIN_SIMILARITY (see comparedPart for handles and numbers).
 *
 * One suggestion per merchant, from its best-scoring alias, highest score first.
 */
export function suggestMerchants(key: string, aliases: AliasCandidate[]): MerchantSuggestion[] {
  const compared = comparedPart(key)
  if (!compared) return []

  const keyBigrams = bigrams(compared)
  const bestByMerchant = new Map<number, MerchantSuggestion>()

  for (const { aliasKey, merchantId } of aliases) {
    const other = comparedPart(aliasKey)
    if (!other) continue
    const score = diceSimilarity(keyBigrams, bigrams(other))
    const prefix = isPrefixMatch(compared, other)
    if (!prefix && score < MIN_SIMILARITY) continue

    const best = bestByMerchant.get(merchantId)
    if (best && best.score >= score) continue
    bestByMerchant.set(merchantId, { merchantId, aliasKey, score, reason: prefix ? 'prefix' : 'similar' })
  }

  return [...bestByMerchant.values()].sort((a, b) => b.score - a.score)
}
