import { CATEGORIES } from '@/theme/expense-tokens'
import { Car, CircleDashed, Shapes } from 'lucide-react-native'
import {
  categoryLetter,
  categoryLook,
  expenseCategoryLook,
  lookSlot,
  OTHER_LOOK,
  tokenLook,
  UNCATEGORIZED_LOOK,
} from './category-look'

describe('categoryLetter', () => {
  it.each([
    ['Pets', 'P'],
    ['personal care', 'P'],
    ['  dairy', 'D'],
    ['école', 'É'],
    ['', '?'],
    ['   ', '?'],
  ])('is %p for %p', (name, letter) => {
    expect(categoryLetter(name)).toBe(letter)
  })
})

describe('categoryLook', () => {
  it('draws a category with a known icon key as that icon on its slot', () => {
    expect(categoryLook({ name: 'Transport', icon: 'car', colorSlot: 2 })).toEqual({ kind: 'icon', icon: Car, slot: 2 })
  })

  it('draws a category with no icon as its first letter on its slot', () => {
    expect(categoryLook({ name: 'pets', icon: null, colorSlot: 6 })).toEqual({ kind: 'letter', letter: 'P', slot: 6 })
  })

  it('draws a category whose icon key the app does not know as its letter', () => {
    expect(categoryLook({ name: 'Dairy', icon: 'milk-bottle', colorSlot: 2 })).toEqual({
      kind: 'letter',
      letter: 'D',
      slot: 2,
    })
  })

  it('keeps a slot past ten as it is: the tile wraps it', () => {
    expect(categoryLook({ name: 'Zoo', icon: null, colorSlot: 11 })).toMatchObject({ slot: 11 })
  })

  it.each(['Other', 'other', ' OTHER '])('draws %p in the neutral look, whatever its slot', (name) => {
    expect(categoryLook({ name, icon: 'car', colorSlot: 3 })).toBe(OTHER_LOOK)
    expect(OTHER_LOOK).toEqual({ kind: 'neutral', icon: Shapes })
  })

  it('draws no category as Uncategorized, in the neutral look', () => {
    expect(categoryLook(null)).toBe(UNCATEGORIZED_LOOK)
    expect(UNCATEGORIZED_LOOK).toEqual({ kind: 'neutral', icon: CircleDashed })
  })

  it('draws a category named Uncategorized as Uncategorized', () => {
    expect(categoryLook({ name: 'Uncategorized', icon: null, colorSlot: 0 })).toBe(UNCATEGORIZED_LOOK)
  })
})

describe('tokenLook', () => {
  it("is a default category's icon on its slot", () => {
    expect(tokenLook(CATEGORIES.travel)).toEqual({ kind: 'icon', icon: CATEGORIES.travel.icon, slot: 2 })
  })
})

describe('expenseCategoryLook', () => {
  it("draws an expense's category from the columns the query returns", () => {
    expect(expenseCategoryLook({ categoryName: 'Pets', categoryIcon: null, categoryColorSlot: 6 })).toEqual({
      kind: 'letter',
      letter: 'P',
      slot: 6,
    })
  })

  it('draws an expense with no category as Uncategorized', () => {
    expect(expenseCategoryLook({ categoryName: 'Uncategorized', categoryIcon: null, categoryColorSlot: null })).toBe(
      UNCATEGORIZED_LOOK
    )
  })
})

describe('lookSlot', () => {
  it('is the slot of an icon or a letter, and null for a neutral look', () => {
    expect(lookSlot(tokenLook(CATEGORIES.grocery))).toBe(1)
    expect(lookSlot(categoryLook({ name: 'Pets', icon: null, colorSlot: 8 }))).toBe(8)
    expect(lookSlot(OTHER_LOOK)).toBeNull()
    expect(lookSlot(UNCATEGORIZED_LOOK)).toBeNull()
  })
})
