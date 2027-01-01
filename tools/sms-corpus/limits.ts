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
  paymentsShown: 81,
  paymentsShownAfterFormats: 81,
  rupeePaymentsShown: 78,
  rupeeAmountWrong: 0,
  foreignShown: 3,
  merchantRightOut: 37,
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
  noneShown: 2,
  noneShownAfterFormats: 2,
  readsNextOut: 79,
  readsNextIn: 80,
}
