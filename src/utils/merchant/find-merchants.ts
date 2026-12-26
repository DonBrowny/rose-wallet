import { merchantKeyFromName } from './merchant-key-from-name'
import { merchantLookupKey } from './merchant-lookup-key'
import { merchantNameFromKey } from './merchant-name-from-key'
import { suggestMerchants } from './suggest-merchants'

export interface NamedMerchant {
  id: number
  name: string
  /** Keys of its other names. */
  otherNames: readonly string[]
}

export interface FoundByName<T> {
  merchant: T
  /** The other name that has what was typed, when its own name does not. */
  otherName?: string
}

/** The merchants with what was typed in one of their names, in the order given. Nothing typed: all of them. */
export function searchMerchants<T extends NamedMerchant>(typed: string, merchants: readonly T[]): FoundByName<T>[] {
  const text = typed.trim().toLowerCase()
  if (!text) return merchants.map((merchant) => ({ merchant }))
  // "dominos" finds Domino's.
  const key = merchantKeyFromName(text)
  const has = (name: string) =>
    name.toLowerCase().includes(text) || (key !== '' && merchantKeyFromName(name).includes(key))

  return merchants.flatMap((merchant): FoundByName<T>[] => {
    if (has(merchant.name)) return [{ merchant }]
    const otherName = merchant.otherNames.find(has)
    return otherName ? [{ merchant, otherName: merchantNameFromKey(otherName) }] : []
  })
}

function keysOf({ name, otherNames }: NamedMerchant): string[] {
  const own = merchantLookupKey(name)
  return own ? [own, ...otherNames] : [...otherNames]
}

/** The other merchants with a name like one of this merchant's, the likeliest first. */
export function similarMerchants<T extends NamedMerchant>(merchant: NamedMerchant, merchants: readonly T[]): T[] {
  const others = merchants.filter(({ id }) => id !== merchant.id)
  const candidates = others.flatMap((other) => keysOf(other).map((aliasKey) => ({ aliasKey, merchantId: other.id })))
  const scores = new Map<number, number>()
  for (const key of keysOf(merchant)) {
    for (const { merchantId, score } of suggestMerchants(key, candidates)) {
      scores.set(merchantId, Math.max(score, scores.get(merchantId) ?? 0))
    }
  }
  return others.filter(({ id }) => scores.has(id)).sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0))
}

/** The other merchant that has this name already: as its own name, or else among its other names. */
export function merchantNamed<T extends NamedMerchant>(
  name: string,
  merchants: readonly T[],
  exceptId: number
): T | undefined {
  const key = merchantLookupKey(name)
  if (!key) return undefined
  const others = merchants.filter(({ id }) => id !== exceptId)
  return (
    others.find((other) => merchantLookupKey(other.name) === key) ??
    others.find(({ otherNames }) => otherNames.includes(key))
  )
}
