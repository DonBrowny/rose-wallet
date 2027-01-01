import { CATEGORIES } from '@/theme/expense-tokens'
import { OTHER_LOOK, tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import { learnedCategory, merchantCategoryLine } from './describe-merchant'

const CATEGORY_LIST = [
  { id: 1, name: 'Food & dining', look: tokenLook(CATEGORIES.food) },
  { id: 2, name: 'Groceries', look: tokenLook(CATEGORIES.grocery) },
  { id: 3, name: 'Other', look: OTHER_LOOK },
]

const line = (setting: Parameters<typeof merchantCategoryLine>[0]['setting'], categoryIds: (number | null)[]) =>
  merchantCategoryLine({ setting, categoryIds }, CATEGORY_LIST)

describe('merchantCategoryLine', () => {
  it('is what the user chose, else where the expenses are', () => {
    expect(line({ categoryId: 2 }, [1])).toEqual({ label: 'Groceries', look: CATEGORY_LIST[1].look })
    expect(line('always-ask', [1])).toEqual({ label: 'Always ask', look: UNCATEGORIZED_LOOK })
    expect(line('automatic', [1])).toEqual({ label: 'Food & dining', look: CATEGORY_LIST[0].look })
    expect(line('automatic', [null, 1, 2])).toEqual({ label: '3 categories', look: UNCATEGORIZED_LOOK })
    expect(line('automatic', [null])).toEqual({ label: 'Uncategorized', look: UNCATEGORIZED_LOOK })
    expect(line('automatic', [])).toEqual({ label: undefined, look: UNCATEGORIZED_LOOK })
  })
})

describe('learnedCategory', () => {
  const NOW = new Date(2027, 0, 1, 12)
  const daysAgo = (days: number) => new Date(2027, 0, 1 - days, 12)
  /** Its newest expenses as categories, the newest first, one a day from yesterday back. */
  const latestOf = (categoryIds: (number | null)[], firstDay = 1) =>
    categoryIds.map((categoryId, index) => ({
      id: 100 - index,
      amount: 100 + index,
      categoryId,
      occurredAt: daysAgo(firstDay + index),
    }))
  const learned = (count: number, categoryIds: (number | null)[], latest = latestOf([])) =>
    learnedCategory({ count, categoryIds, latest }, CATEGORY_LIST, NOW)

  it('is there once a scan would file every spend there, never Other', () => {
    expect(learned(3, [1])).toBe('Food & dining')
    expect(learned(2, [1])).toBeNull()
    expect(learned(9, [1, 2])).toBeNull()
    expect(learned(9, [3])).toBeNull()
    expect(learned(9, [null])).toBeNull()
    expect(learned(0, [])).toBeNull()
  })

  it('is what a scan files new spends under by the recent ones (#284)', () => {
    expect(learned(6, [1, 2], latestOf([1, 1, 2, 1, 2]))).toBe('Food & dining')
    expect(learned(6, [1, 2], latestOf([2, 1, 1, 1, 1]))).toBeNull()
    expect(learned(6, [1, 2], latestOf([1, 2, 1, 2, 1], 200))).toBeNull()
    expect(learned(5, [3, 1], latestOf([3, 3, 3, 1, 1]))).toBeNull()
  })
})
