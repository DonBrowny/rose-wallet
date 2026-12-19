import { SUGGESTED_CATEGORIES } from '@/constants/categories'
import { CATEGORIES } from '@/theme/expense-tokens'
import { builtInLook, isNeutralCategoryName, normalizeCategoryName } from './built-in-look'
import { CATEGORY_ICONS } from './category-icons'

describe('normalizeCategoryName', () => {
  it.each([
    ['Food & dining', 'food and dining'],
    ['  FOOD   and  Dining ', 'food and dining'],
    ['Rent&Home', 'rent and home'],
    ['Personal Care', 'personal care'],
  ])('reads %p as %p', (name, normalized) => {
    expect(normalizeCategoryName(name)).toBe(normalized)
  })
})

describe('builtInLook', () => {
  it.each(Object.values(CATEGORIES))('gives $label the icon and slot of the design', (token) => {
    const look = builtInLook(token.label)

    expect(look).not.toBeNull()
    expect(CATEGORY_ICONS[look!.icon]).toBe(token.icon)
    expect(look!.slot).toBe(token.slot)
  })

  it.each([
    ['Food', CATEGORIES.food],
    ['Transportation', CATEGORIES.travel],
    ['Groceries', CATEGORIES.grocery],
    ['Entertainment', CATEGORIES.fun],
  ])('gives the old name %s the look of %s', (name, token) => {
    const look = builtInLook(name)

    expect(CATEGORY_ICONS[look!.icon]).toBe(token.icon)
    expect(look!.slot).toBe(token.slot)
  })

  it.each([
    ['Vegetables', 'carrot', CATEGORIES.edu.slot],
    ['Fruits', 'apple', CATEGORIES.health.slot],
    ['Utilities', 'zap', CATEGORIES.bills.slot],
    ['Personal Care', 'bath', CATEGORIES.shop.slot],
  ])('gives the old name %s an icon of its own (%s) and a slot', (name, icon, slot) => {
    expect(builtInLook(name)).toEqual({ icon, slot })
  })

  it('knows every name onboarding suggested before the redesign', () => {
    for (const name of SUGGESTED_CATEGORIES) {
      expect(builtInLook(name)).not.toBeNull()
    }
  })

  it('ignores case, spaces and & against "and"', () => {
    expect(builtInLook('  food AND dining ')).toEqual(builtInLook('Food & dining'))
    expect(builtInLook('rent and home')).toEqual(builtInLook('Rent & home'))
    expect(builtInLook('TRANSPORT')).toEqual(builtInLook('Transport'))
  })

  it.each(['Pets', 'Dairy', 'Other', 'Uncategorized', '', 'Foods'])('gives %p no built-in look', (name) => {
    expect(builtInLook(name)).toBeNull()
  })
})

describe('isNeutralCategoryName', () => {
  it.each(['Other', ' other ', 'OTHER', 'Uncategorized', 'uncategorised'])('is true for %p', (name) => {
    expect(isNeutralCategoryName(name)).toBe(true)
  })

  it.each(['Others', 'Pets', 'Food'])('is false for %p', (name) => {
    expect(isNeutralCategoryName(name)).toBe(false)
  })
})

describe('CATEGORY_ICONS', () => {
  // The keys are stored in categories.icon: renaming or removing one would lose a user's icon.
  it('keeps every stored key', () => {
    expect(Object.keys(CATEGORY_ICONS)).toEqual(
      expect.arrayContaining([
        'utensils',
        'shopping-cart',
        'car',
        'receipt',
        'shopping-bag',
        'heart-pulse',
        'clapperboard',
        'house',
        'gift',
        'book-open',
        'carrot',
        'apple',
        'zap',
        'bath',
      ])
    )
  })
})
