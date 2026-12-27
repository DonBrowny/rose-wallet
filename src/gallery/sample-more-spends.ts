import type { MoreSpendsOffer } from '@/types/review-spend'
import { LONG } from './sample-spends'
import { STORY_PICKER_CATEGORIES } from './story-categories'

/** Offers to add more spends of a merchant, for stories and their specs, as of sample-spends' NOW. */
const [FOOD, , , BILLS] = STORY_PICKER_CATEGORIES

export const MORE_SWIGGY: MoreSpendsOffer = {
  id: 21,
  merchant: 'Swiggy',
  count: 9,
  total: 3870,
  category: FOOD,
  latest: [
    { id: 31, date: new Date(2026, 7, 18, 13, 12), amount: 263 },
    { id: 32, date: new Date(2026, 7, 17, 20, 40), amount: 486 },
    { id: 33, date: new Date(2026, 7, 16, 21, 5), amount: 356.5 },
  ],
  position: 0,
}

/** One amount only: the wallet is used for several things. */
export const MORE_OF_ONE_AMOUNT: MoreSpendsOffer = {
  id: 22,
  merchant: 'Amazon Pay',
  count: 3,
  total: 2397,
  amount: 799,
  category: BILLS,
  latest: [
    { id: 41, date: new Date(2026, 7, 5, 9, 0), amount: 799 },
    { id: 42, date: new Date(2026, 6, 5, 9, 2), amount: 799 },
    { id: 43, date: new Date(2026, 5, 5, 9, 1), amount: 799 },
  ],
  position: 0,
}

/** The fewest there can be. */
export const TWO_MORE: MoreSpendsOffer = {
  ...MORE_SWIGGY,
  count: 2,
  total: 749,
  latest: MORE_SWIGGY.latest.slice(0, 2),
}

/** Everything long. */
export const MANY_MORE: MoreSpendsOffer = {
  id: 23,
  merchant: LONG.merchant,
  count: 1125,
  total: 123456789.5,
  category: LONG.category,
  latest: [
    { id: 51, date: new Date(2026, 7, 16, 23, 45), amount: LONG.amount },
    { id: 52, date: new Date(2026, 7, 12, 22, 10), amount: 10250000 },
    { id: 53, date: new Date(2026, 7, 11, 12, 30), amount: 99.5 },
  ],
  position: 0,
}
