import { CATEGORIES } from '@/theme/expense-tokens'
import type { ListedMerchant } from '@/ui/organisms/merchants-view/merchants-view'
import { tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'

const food = { look: tokenLook(CATEGORIES.food), category: CATEGORIES.food.label }
const grocery = { look: tokenLook(CATEGORIES.grocery), category: CATEGORIES.grocery.label }
const travel = { look: tokenLook(CATEGORIES.travel), category: CATEGORIES.travel.label }

/** Merchants as the list shows them, the one with the most expenses first. For stories. */
export const STORY_MERCHANTS: ListedMerchant[] = [
  { id: 1, name: 'Swiggy', otherNames: ['bundl technologies'], count: 84, ...food },
  { id: 2, name: 'Paytm', otherNames: [], count: 37, look: UNCATEGORIZED_LOOK, category: 'Always ask' },
  { id: 3, name: 'Uber', otherNames: ['uber india'], count: 31, ...travel },
  { id: 4, name: 'BigBasket', otherNames: [], count: 22, ...grocery },
  { id: 5, name: 'Amazon', otherNames: [], count: 14, look: UNCATEGORIZED_LOOK, category: '4 categories' },
  { id: 6, name: 'SWIGGY INSTAMART', otherNames: [], count: 12, ...grocery },
  { id: 7, name: 'Blue Tokai Coffee', otherNames: [], count: 6, ...food },
  { id: 8, name: '9876543210@ybl', otherNames: [], count: 1, look: UNCATEGORIZED_LOOK, category: 'Uncategorized' },
  { id: 9, name: 'Corner Dairy', otherNames: [], count: 0, look: UNCATEGORIZED_LOOK },
]

/** Long names and large counts. For stories. */
export const STORY_LONG_MERCHANTS: ListedMerchant[] = [
  { ...STORY_MERCHANTS[0], name: 'SUNRISE ORGANIC DAIRY AND FARM PRODUCTS PVT LTD INDIRANAGAR', count: 12345 },
  { ...STORY_MERCHANTS[2], name: 'INDIANRAILWAYCATERINGANDTOURISMCORPORATION@okhdfcbank', category: 'Transportation' },
  { ...STORY_MERCHANTS[1], category: 'Weekend trips with the family' },
]
