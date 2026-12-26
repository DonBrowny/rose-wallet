import type { Expense } from '@/types/expense'

/** What a scan added, for stories and their specs: the bills and shops of a week, made up. */
export const NOW = new Date(2026, 7, 18, 21, 30)

const FOOD = { categoryName: 'Food & dining', categoryIcon: 'utensils', categoryColorSlot: 0 }
const GROCERIES = { categoryName: 'Groceries', categoryIcon: 'shopping-cart', categoryColorSlot: 1 }
const TRANSPORT = { categoryName: 'Transportation', categoryIcon: 'car', categoryColorSlot: 2 }
const BILLS = { categoryName: 'Internet & phone', categoryIcon: null, categoryColorSlot: 3 }

function spend(id: number, merchantName: string, amount: number, day: number, category: typeof FOOD | typeof BILLS) {
  return { id, merchantName, amount, occurredAt: new Date(2026, 7, day, 13), source: 'sms' as const, ...category }
}

export const ADDED: Expense[] = [
  spend(9, 'Swiggy', 263, 18, FOOD),
  spend(8, 'Uber', 312.5, 18, TRANSPORT),
  spend(7, 'BigBasket', 1240, 17, GROCERIES),
  spend(6, 'Paytm', 799, 16, BILLS),
  spend(5, 'Swiggy', 486, 16, FOOD),
  spend(4, 'Zepto', 356, 15, GROCERIES),
  spend(3, 'Blue Tokai', 420, 14, FOOD),
  spend(2, 'Uber', 188, 13, TRANSPORT),
  spend(1, 'Swiggy', 145.5, 12, FOOD),
]

export const LONG: Expense = {
  ...spend(10, 'The Very Long Name Of A Cooperative Department Store And Sons Private Limited', 12345678.9, 12, FOOD),
  categoryName: 'Weekend trips with the whole family and friends from college',
  categoryIcon: null,
  categoryColorSlot: 5,
}
