import type { ReviewSpend } from '@/types/review-spend'
import { categoryLook, OTHER_LOOK } from '@/utils/category/category-look'
import { STORY_PICKER_CATEGORIES } from './story-categories'

/** The spends of 13-SMS-review and 14-SMS-review-list, for stories and their specs. Made-up messages only. */
export const NOW = new Date(2026, 7, 18, 21, 30)

const [, groceries, , , , health, fun] = STORY_PICKER_CATEGORIES

export const SWIGGY: ReviewSpend = {
  id: 1,
  merchant: 'Swiggy Instamart',
  amount: 642,
  date: new Date(2026, 7, 18, 19, 58),
  sender: 'AD-HDFCBK-S',
  message: 'HDFC Bank: Rs.642.00 debited from a/c XX4412 on 18-08-26 to SWIGGY INSTAMART. Ref 55219980.',
  category: groceries,
}

export const APOLLO: ReviewSpend = {
  id: 2,
  merchant: 'Apollo Pharmacy',
  amount: 385,
  date: new Date(2026, 7, 18, 18, 20),
  sender: 'AD-HDFCBK-S',
  message: 'HDFC Bank: Rs.385.00 debited from a/c XX4412 on 18-08-26 to APOLLO PHARM. Ref 55219102.',
  category: health,
}

export const PVR: ReviewSpend = {
  id: 3,
  merchant: 'PVR Cinemas',
  amount: 940,
  date: new Date(2026, 7, 17, 20, 2),
  sender: 'AD-HDFCBK-S',
  message: 'HDFC Bank: Rs.940.00 debited from a/c XX4412 on 17-08-26 to PVR LTD. Ref 55201233.',
  category: fun,
}

export const SPENDS = [SWIGGY, APOLLO, PVR]

/** No merchant and no account in the message, and no category known. */
export const UNKNOWN: ReviewSpend = {
  id: 4,
  merchant: 'Unknown',
  amount: 99.5,
  date: new Date(2026, 7, 14, 7, 5),
  sender: 'VM-PAYTMB-S',
  message: 'Rs.99.50 paid from your wallet.',
  category: { id: null, name: 'Other', look: OTHER_LOOK },
}

/** A long merchant and message, a large amount and a category of the user's own. */
export const LONG: ReviewSpend = {
  id: 5,
  merchant: 'The Very Long Name Of A Cooperative Department Store And Sons Private Limited',
  amount: 12345678.9,
  date: new Date(2026, 7, 12, 23, 45),
  sender: 'VM-THEVERYLONGCOOPERATIVEBANKNAME-S',
  message:
    'Rs.1,23,45,678.90 debited from a/c XX4412 on 12-08-26 to THE VERY LONG NAME OF A COOPERATIVE DEPARTMENT STORE AND SONS PVT LTD. Avl bal Rs.41,220.10. Not you? Call 18002586161 or visit https://example.com/report/a-payment-you-did-not-make/now to block your card and raise a dispute with your branch.',
  category: {
    id: 11,
    name: 'Weekend trips with the whole family and friends from college',
    look: categoryLook({ name: 'Weekend trips', icon: null, colorSlot: 5 }),
  },
}

/** A message of seven lines, as HDFC Bank writes them for UPI. */
export const SEVEN_LINES: ReviewSpend = {
  id: 6,
  merchant: 'SWIGGY DEMO TOWN',
  amount: 263,
  date: new Date(2026, 7, 18, 20, 41),
  sender: 'AD-HDFCBK-S',
  message:
    'Sent Rs.263.00\nFrom HDFC Bank A/C *4412\nTo SWIGGY DEMO TOWN\nOn 18/08/26\nRef 000000000001\nNot You?\nCall 00000000000/SMS BLOCK UPI to 0000000000',
  category: { id: null, name: 'Other', look: OTHER_LOOK },
}
