import { recentCategories, searchCategories, usesCategorySearch, type SearchableCategory } from './category-search'

function category(id: number, name: string, lastUsed?: number | null): SearchableCategory {
  return { id, name, lastUsed }
}

const CATEGORIES = [
  category(1, 'Food & Dining', 500),
  category(2, 'Groceries', 900),
  category(3, 'Personal care', 100),
  category(4, 'Pets', null),
  category(5, 'Healthcare', 300),
  category(6, 'Other', 800),
  category(7, 'Bills'),
]

function names(list: readonly SearchableCategory[]): string[] {
  return list.map(({ name }) => name)
}

describe('usesCategorySearch', () => {
  it('keeps the grid up to 12 categories and searches from 13', () => {
    expect(usesCategorySearch(12)).toBe(false)
    expect(usesCategorySearch(13)).toBe(true)
  })
})

describe('recentCategories', () => {
  it('lists the latest used first, then the never used in their order', () => {
    expect(names(recentCategories(CATEGORIES, null, 7))).toEqual([
      'Groceries',
      'Other',
      'Food & Dining',
      'Healthcare',
      'Personal care',
      'Pets',
      'Bills',
    ])
  })

  it('stops at the limit', () => {
    expect(names(recentCategories(CATEGORIES, null, 2))).toEqual(['Groceries', 'Other'])
  })

  it('keeps the order when the chosen one is among them', () => {
    expect(names(recentCategories(CATEGORIES, 6, 3))).toEqual(['Groceries', 'Other', 'Food & Dining'])
  })

  it('puts the chosen one first when it is not among them', () => {
    expect(names(recentCategories(CATEGORIES, 7, 3))).toEqual(['Bills', 'Groceries', 'Other'])
  })

  it('ignores a chosen id no category has', () => {
    expect(names(recentCategories(CATEGORIES, 99, 2))).toEqual(['Groceries', 'Other'])
  })
})

describe('searchCategories', () => {
  it('offers to create the name, then the close matches, as 71 draws "Pet care"', () => {
    expect(searchCategories('Pet care', CATEGORIES, 5)).toEqual({
      create: 'Pet care',
      matches: [CATEGORIES[3], CATEGORIES[2], CATEGORIES[4]],
    })
  })

  it('shows nothing for an empty or blank name', () => {
    expect(searchCategories('  ', CATEGORIES, 5)).toEqual({ create: null, matches: [] })
  })

  it('trims the name it offers', () => {
    expect(searchCategories('  Rent ', CATEGORIES, 5).create).toBe('Rent')
  })

  it('never offers a name a category has, in any capitals or spacing, and puts that one first', () => {
    const result = searchCategories('pets', CATEGORIES, 5)
    expect(result.create).toBeNull()
    expect(result.matches[0]).toBe(CATEGORIES[3])
    expect(searchCategories('FOOD and dining', CATEGORIES, 5)).toEqual({ create: null, matches: [CATEGORIES[0]] })
  })

  it('never offers Other or Uncategorized', () => {
    expect(searchCategories('other', CATEGORIES, 5).create).toBeNull()
    expect(searchCategories('Uncategorized', CATEGORIES, 5).create).toBeNull()
  })

  it('finds a name by the start of any of its words', () => {
    expect(names(searchCategories('din', CATEGORIES, 5).matches)).toEqual(['Food & Dining'])
    expect(names(searchCategories('g', CATEGORIES, 5).matches)).toEqual(['Groceries'])
  })

  it('does not find a name by its "&" or "and"', () => {
    expect(names(searchCategories('a', CATEGORIES, 5).matches)).toEqual([])
    expect(names(searchCategories('Fruits and veg', CATEGORIES, 5).matches)).toEqual([])
    expect(names(searchCategories('Rent & home', CATEGORIES, 5).matches)).toEqual([])
    expect(names(searchCategories('food & d', CATEGORIES, 5).matches)).toEqual(['Food & Dining'])
  })

  it('still finds a word with "and" in it', () => {
    const list = [category(1, 'Candles'), category(2, 'Food & Dining')]
    expect(names(searchCategories('and', list, 5).matches)).toEqual(['Candles'])
    expect(names(searchCategories('gifts and', list, 5).matches)).toEqual([])
  })

  it('finds a word inside a name from three letters', () => {
    expect(names(searchCategories('care', CATEGORIES, 5).matches)).toEqual(['Personal care', 'Healthcare'])
    expect(names(searchCategories('ar', CATEGORIES, 5).matches)).toEqual([])
  })

  it('puts a name that starts with what was typed before one that only has a word of it', () => {
    const list = [category(1, 'Home care'), category(2, 'Care home')]
    expect(names(searchCategories('care', list, 5).matches)).toEqual(['Care home', 'Home care'])
  })

  it('adds a name a typo away', () => {
    expect(names(searchCategories('Grocries', CATEGORIES, 5).matches)).toEqual(['Groceries'])
  })

  it('stops at the limit', () => {
    const many = Array.from({ length: 8 }, (_, index) => category(index, `Shop ${index}`))
    expect(searchCategories('shop', many, 5).matches).toHaveLength(5)
  })

  it('finds nothing for a name no category is near', () => {
    expect(searchCategories('Zoo', CATEGORIES, 5)).toEqual({ create: 'Zoo', matches: [] })
  })
})
