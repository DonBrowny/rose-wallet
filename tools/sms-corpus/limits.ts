import type { CountKey } from './count-reading'

/**
 * The limits of the public count, one per count, at today's counts. The side of each (at least, at most) is in
 * COUNT_RULES.
 *
 * A change that makes a count better raises (or, for "at most", lowers) its limit here in the same pull request: the
 * spec fails until it does, and says to what. A change that makes a count worse says why in its pull request, and the
 * owner decides. See README.md.
 */
export const LIMITS: Record<CountKey, number> = {
  // 81 before #268: three foreign IDFC spends showed the card's limit as the amount. #268 shows them not at all, as
  // its "Settle first" decided (no card for a spend in another currency; #289 row 2).
  paymentsShown: 78,
  paymentsShownAfterFormats: 78,
  rupeePaymentsShown: 78,
  rupeeAmountWrong: 0,
  foreignShown: 0,
  // 37 before #272: the shop after "on" that follows a date, in "; NAME credited", between slashes and after "Info:".
  merchantRightOut: 47,
  referenceRight: 72,
  referenceWrong: 0,
  accountRight: 157,
  accountWrong: 2,
  completedOut: 81,
  completedIn: 2,
  completedSecond: 1,
  completedNone: 1,
  moneyLeftIn: 0,
  inShown: 2,
  inShownAfterFormats: 2,
  secondShown: 1,
  secondShownAfterFormats: 1,
  noneShown: 1,
  noneShownAfterFormats: 1,
  readsNextOut: 82,
  readsNextIn: 80,
}
