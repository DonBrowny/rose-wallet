import type { ReviewSpend, SameExpenseQuestion } from '@/types/review-spend'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import { LONG, SWIGGY, UNKNOWN } from './sample-spends'
import { STORY_PICKER_CATEGORIES } from './story-categories'

/** Spends beside the recorded expense they may be, for stories and their specs. */
const [FOOD, , , BILLS] = STORY_PICKER_CATEGORIES
const SHOPPING = { id: 90, name: 'Shopping', look: tokenLook(CATEGORIES.shop) }

const DAIRY: ReviewSpend = {
  ...SWIGGY,
  id: 61,
  merchant: 'SUNRISE DAIRY',
  amount: 200,
  date: new Date(2026, 2, 3, 17, 42),
}

/** Typed in by the user, under a name of their own. */
export const SAME_AS_TYPED: SameExpenseQuestion = {
  spend: DAIRY,
  isCategoryPicked: false,
  recorded: {
    id: 71,
    merchant: 'Chai with Ravi',
    category: FOOD.name,
    amount: 200,
    date: new Date(2026, 2, 3),
    source: 'manual',
    isDeleted: false,
  },
}

/** From another SMS: only the time tells the two apart. The user picked a category on the card. */
export const SAME_AS_SMS: SameExpenseQuestion = {
  spend: { ...DAIRY, category: BILLS },
  isCategoryPicked: true,
  recorded: {
    ...SAME_AS_TYPED.recorded,
    merchant: 'SUNRISE DAIRY',
    source: 'sms',
    date: new Date(2026, 2, 3, 9, 5),
  },
}

/** Neither side names a merchant, and the recorded one has no category. */
export const SAME_WITH_NO_MERCHANT: SameExpenseQuestion = {
  spend: UNKNOWN,
  isCategoryPicked: false,
  recorded: {
    id: 71,
    merchant: null,
    category: null,
    amount: UNKNOWN.amount,
    date: UNKNOWN.date,
    source: 'statement',
    isDeleted: false,
  },
}

export const SAME_AS_DELETED: SameExpenseQuestion = {
  ...SAME_AS_TYPED,
  recorded: { ...SAME_AS_TYPED.recorded, isDeleted: true },
}

/** Typed on New expense, beside the payment that the bank's message brought. */
export const TYPED_WITH_RECEIPTS: SameExpenseQuestion = {
  spend: { merchant: 'Mixer grinder', amount: 5539, date: new Date(2026, 11, 12, 18, 42), category: SHOPPING },
  isCategoryPicked: true,
  recorded: {
    id: 72,
    merchant: 'Kaveri Electronics',
    category: SHOPPING.name,
    amount: 5539,
    date: new Date(2026, 11, 12, 16, 5),
    source: 'sms',
    isDeleted: false,
  },
}

/** Everything long, and an amount in crores. */
export const SAME_LONG: SameExpenseQuestion = {
  spend: LONG,
  isCategoryPicked: true,
  recorded: {
    id: 71,
    merchant: 'The Cooperative Department Store near the old railway station',
    category: FOOD.name,
    amount: LONG.amount,
    date: LONG.date,
    source: 'statement',
    isDeleted: false,
  },
}
