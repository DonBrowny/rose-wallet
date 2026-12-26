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
  const learned = (count: number, categoryIds: (number | null)[]) =>
    learnedCategory({ count, categoryIds }, CATEGORY_LIST)

  it('is there once a scan would file every spend there, never Other', () => {
    expect(learned(3, [1])).toBe('Food & dining')
    expect(learned(2, [1])).toBeNull()
    expect(learned(9, [1, 2])).toBeNull()
    expect(learned(9, [3])).toBeNull()
    expect(learned(9, [null])).toBeNull()
    expect(learned(0, [])).toBeNull()
  })
})
