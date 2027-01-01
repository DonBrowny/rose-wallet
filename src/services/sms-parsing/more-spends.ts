import { addableSpends, addSpends, type AddableSpend } from './addable-spends'
import { fetchReviewQueue, type QueuedSpend } from './review-queue'

/** The merchant of a spend the user added, and what it cost. */
export interface AddedSpend {
  merchantId: number
  amount: number
}

/** What waits from the merchant of a spend the user added, and Rose is now sure about. */
export interface MoreSpends {
  /** At least two, the newest first. */
  spends: AddableSpend[]
  categoryId: number
  /** Set when Rose is sure of this amount only: the merchant is used for several things. */
  amount?: number
}

/**
 * For each spend the user added, the waiting spends of its merchant that a scan would add now, when there are two or
 * more, all in one category. When Rose is sure of one amount only, those of that amount.
 */
export async function findMoreSpends(
  queue: readonly QueuedSpend[],
  added: readonly AddedSpend[]
): Promise<(MoreSpends | null)[]> {
  const isLike = ({ merchantId, amount }: AddedSpend, { sure, amount: other }: QueuedSpend) =>
    !!sure && sure.namesakeIds.includes(merchantId) && (sure.isAnyAmount || isSameAmount(amount, other))
  // Asked after every Add, and mostly there is nothing: the other checks read the ledger.
  if (!added.some((spend) => queue.filter((queued) => isLike(spend, queued)).length > 1)) return added.map(() => null)

  const addable = (await addableSpends(queue)).reverse()
  return added.map((spend) => {
    const alike = addable.filter(({ spend: other, sure }) => isLike(spend, { ...other, sure, guessId: null }))
    // One offer has one category: a wallet's bill is not offered with its shopping. That of the amount added, if any.
    const lead = alike.find(({ spend: other }) => isSameAmount(other.amount, spend.amount)) ?? alike[0]
    const spends = alike.filter(({ sure }) => sure.categoryId === lead?.sure.categoryId)
    if (spends.length < 2) return null
    const [{ sure }] = spends
    return { spends, categoryId: sure.categoryId, amount: sure.isAnyAmount ? undefined : spend.amount }
  })
}

/**
 * Adds what was offered, all of it or none, and resolves to the ids of the new expenses. When that is no longer what
 * a scan would add, it adds nothing and resolves to null: the offer has to be shown again. `leftOut`: the messages of
 * those the user has given a category of their own meanwhile.
 */
export async function addMoreSpends(
  offered: MoreSpends,
  added: AddedSpend,
  leftOut: ReadonlySet<number> = new Set()
): Promise<number[] | null> {
  const [now] = await findMoreSpends(await fetchReviewQueue(), [added])
  if (!now || !isSameOffer(now, offered)) return null
  // The oldest first, as a scan adds them.
  return addSpends(now.spends.filter(({ sms }) => !leftOut.has(sms.smsId)).reverse())
}

function isSameOffer(a: MoreSpends, b: MoreSpends): boolean {
  return (
    a.categoryId === b.categoryId &&
    a.spends.length === b.spends.length &&
    a.spends.every(({ sms }, index) => sms.smsId === b.spends[index].sms.smsId)
  )
}

function isSameAmount(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100)
}
