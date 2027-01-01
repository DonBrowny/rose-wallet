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
  // 89 after #269: payments worded as "Dr", "used at", "Txn … Card … At" or "Rs:151.00", and a debit that also says
  // "will be credited", show in the review.
  paymentsShown: 89,
  rupeePaymentsShown: 89,
  paymentsShownAfterFormats: 89,
  rupeeAmountWrong: 0,
  foreignShown: 0,
  // 44 of 79 before #272 (37 of 67 before #269): the shop after "on" that follows a date, in "; NAME credited",
  // between slashes after a payment rail and after "Info:".
  merchantRightOut: 54,
  referenceRight: 72,
  referenceWrong: 0,
  accountRight: 157,
  accountWrong: 2,
  completedOut: 92,
  completedIn: 0,
  completedSecond: 0,
  completedNone: 1,
  moneyLeftIn: 0,
  inShown: 0,
  inShownAfterFormats: 0,
  secondShown: 0,
  secondShownAfterFormats: 0,
  noneShown: 0,
  noneShownAfterFormats: 0,
  readsOwnOut: 104,
  readsOwnIn: 100,
  readsNextOut: 104,
  readsNextIn: 100,
  // #276: with a format from each other message in use, 57 messages have an alike format that reads them right (51
  // before #275). The most alike one alone read 55 of them; the most alike that reads them reads all 57.
  readByAlikeFormat: 57,
  alikeReadLost: 0,
  alikeAmountWrong: 0,
  // #279: with a format from each other message ignored, 54 messages were held back by one that is not the same and
  // does not read them, 40 of them by one with a place for the merchant. Now an ignored format holds back only what is
  // the same or what its template reads, and one with no place for the merchant what is alike unless a format in use
  // reads it: the 14 left are all of that kind.
  heldBackByLikeness: 14,
  heldBackByLikenessWithMerchant: 0,
  // 13 of 45 before #277, and 17 of 28 with a place: a draft whose messages name different shops gets a place where
  // they differ.
  draftsRight: 16,
  draftsNamesPlaced: 20,
  draftAmountWrong: 0,
  // #281: Scan SMS drafts formats, and the review reads with them: 57 merchants right of 79, against 54 with the first
  // reading alone (merchantRightOut). No amount that was right becomes wrong.
  merchantRightAfterScan: 57,
  amountLostAfterScan: 0,
  // #282: of 8 drafted spend formats with three or more payments, 2 approve themselves once the user has added their
  // messages as labelled; none of them reads the next message of its wording wrong.
  formatsApproveThemselves: 2,
  selfApprovedNextWrong: 0,
  // #283: no drafted spend format would say that it can't read its own wording with other values.
  falseStops: 0,
}
