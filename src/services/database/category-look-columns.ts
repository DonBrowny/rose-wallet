import { categories } from '@/db/schema'

/**
 * The columns an expense query selects to draw the expense's category: its name, icon and colour
 * slot. Join categories on transactions.category_id with a left join: all three are null for an
 * expense with no category. Turn them into a look with `expenseCategoryLook`.
 */
export const categoryLookColumns = {
  categoryName: categories.name,
  categoryIcon: categories.icon,
  categoryColorSlot: categories.colorSlot,
}
