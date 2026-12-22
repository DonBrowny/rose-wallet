import type { Category } from '@/db/schema'
import { CATEGORIES } from '@/theme/expense-tokens'
import { onboardingChoice } from './onboarding-choice'

function category(id: number, name: string, isFavorite = false): Category {
  return { id, name, parentId: null, isFavorite, icon: null, colorSlot: id }
}

describe('onboardingChoice', () => {
  it('offers a new user the design’s ten, the first four chosen', () => {
    const { offered, selected } = onboardingChoice([])

    expect(offered.map((option) => option.name)).toEqual([
      'Food & dining',
      'Groceries',
      'Transport',
      'Bills',
      'Shopping',
      'Health',
      'Entertainment',
      'Rent & home',
      'Gifts',
      'Learning',
    ])
    expect(selected).toEqual(['Food & dining', 'Groceries', 'Transport', 'Bills'])
  })

  it('draws each of the ten with its own icon and colour', () => {
    const { offered } = onboardingChoice([])

    expect(offered[0].look).toEqual({ kind: 'icon', icon: CATEGORIES.food.icon, slot: 0 })
    expect(offered.map((option) => option.look.kind === 'icon' && option.look.slot)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ])
  })

  it('offers an existing user their own categories, those on the strip chosen', () => {
    const { offered, selected } = onboardingChoice([
      category(1, 'Pets', true),
      category(2, 'Fuel'),
      category(3, 'Other', true),
    ])

    expect(offered.map((option) => option.name)).toEqual(['Pets', 'Fuel', 'Other'])
    expect(offered[0].look).toEqual({ kind: 'letter', letter: 'P', slot: 1 })
    expect(offered[2].look.kind).toBe('neutral')
    expect(selected).toEqual(['Pets', 'Other'])
  })

  it('chooses four at most, and offers a repeated name once', () => {
    const stored = ['A', 'B', 'C', 'D', 'E', 'A'].map((name, index) => category(index + 1, name, true))

    const { offered, selected } = onboardingChoice(stored)

    expect(offered.map((option) => option.name)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(selected).toEqual(['A', 'B', 'C', 'D'])
  })

  it('offers a new user’s own names last, by letter, on the slot each gets when saved, not chosen', () => {
    const { offered, selected } = onboardingChoice([], ['Pets'])

    expect(offered).toHaveLength(11)
    expect(offered[10]).toEqual({ name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 0 } })
    expect(selected).toEqual(['Food & dining', 'Groceries', 'Transport', 'Bills'])
  })

  it('offers an existing user’s added names after their own, on the next free slots', () => {
    const { offered } = onboardingChoice([category(0, 'Fuel'), category(1, 'Rent')], ['Pets', 'Dairy'])

    expect(offered.slice(2)).toEqual([
      { name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 2 } },
      { name: 'Dairy', look: { kind: 'letter', letter: 'D', slot: 3 } },
    ])
  })

  it('offers an added name once after it is saved', () => {
    const { offered } = onboardingChoice([category(0, 'Fuel'), category(1, 'Pets')], ['Pets'])

    expect(offered.map(({ name }) => name)).toEqual(['Fuel', 'Pets'])
  })
})
