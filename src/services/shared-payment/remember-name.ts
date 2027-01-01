import { merchantAliasRejections, merchants, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { addMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { isPartialKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { and, eq, isNull } from 'drizzle-orm'
import type { RememberedName, SavedSharedPayment } from './save-shared-payment'

/** The merchant's name on a receipt, and the one the user typed over it. */
export interface CorrectedName {
  read: string
  typed: string
}

/** To make the receipt's name another name of the merchant that the expense was added under. */
export interface NameOffer extends CorrectedName {
  /** The receipt's name, as merchants are looked up. */
  key: string
  merchantId: number
  merchantName: string
}

/** Null for a name that says no merchant for certain. */
function certainKey(name: string): string | null {
  return isPartialKey(name) ? null : merchantLookupKey(name)
}

/**
 * Whether Rose may ask to use the merchant of this expense for the receipt's name from now on. Null when one of the names
 * has no key that is its own, when the receipt's name is that of a merchant already (this one, or another one: combining
 * the two is for Settings › Merchants), and when the user has said that it is not this merchant's. It writes nothing.
 */
export async function findNameOffer(db: AppDb, transactionId: number, names: CorrectedName): Promise<NameOffer | null> {
  const key = certainKey(names.read)
  if (!key || !certainKey(names.typed)) return null
  const [merchant] = await db
    .select({ id: merchants.id, name: merchants.name })
    .from(transactions)
    .innerJoin(merchants, eq(transactions.merchantId, merchants.id))
    .where(and(eq(transactions.id, transactionId), isNull(transactions.deletedAt)))
  if (!merchant || (await loadKnownMerchants(db)).find(key)) return null
  const [rejection] = await db
    .select({ id: merchantAliasRejections.id })
    .from(merchantAliasRejections)
    .where(and(eq(merchantAliasRejections.aliasKey, key), eq(merchantAliasRejections.merchantId, merchant.id)))
  return rejection ? null : { ...names, key, merchantId: merchant.id, merchantName: merchant.name }
}

/**
 * The user said yes to an offer. All that was asked for it is asked again: Rose can be open behind the sheet. Null when
 * it does not hold any more, and then nothing is written. The result goes into `rememberedName`, for undoSharedPayment.
 */
export async function rememberName(
  db: AppDb,
  { transactionId }: SavedSharedPayment,
  offer: NameOffer
): Promise<RememberedName | null> {
  const current = await findNameOffer(db, transactionId, offer)
  if (current?.merchantId !== offer.merchantId) return null
  const { id, merchantId } = await addMerchantAlias(db, offer.key, offer.merchantId)
  return merchantId === offer.merchantId ? { aliasId: id, merchantId } : null
}
