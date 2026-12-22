import { UNASSIGNED_COLOR_SLOT } from '@/db/schema'
import { CATEGORIES } from '@/theme/expense-tokens'
import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { Shapes } from 'lucide-react-native'
import {
  COLOR_SLOT_COUNT,
  lookForNewCategory,
  looksForNewCategories,
  newCategoryLook,
  nextColorSlot,
  planCategoryLooks,
  usedColorSlots,
  type StoredCategory,
} from './next-color-slot'

const ALL_SLOTS = Array.from({ length: COLOR_SLOT_COUNT }, (_, slot) => slot)

describe('nextColorSlot', () => {
  it('has as many slots as every theme has category colours', () => {
    for (const theme of [light, dark, extraDark]) {
      expect(theme.categories).toHaveLength(COLOR_SLOT_COUNT)
    }
  })

  it('takes the lowest slot when nothing is used', () => {
    expect(nextColorSlot([])).toBe(0)
  })

  it('takes the preferred slot when it is free', () => {
    expect(nextColorSlot([0, 1], 7)).toBe(7)
  })

  it('takes the lowest free slot when the preferred one is taken', () => {
    expect(nextColorSlot([0, 1, 7], 7)).toBe(2)
  })

  it('takes the lowest free slot, not the next after the highest', () => {
    expect(nextColorSlot([0, 1, 3, 4])).toBe(2)
  })

  it('never gives a used slot while one is free', () => {
    // Every subset of the ten, as a bit mask.
    for (let mask = 0; mask < 2 ** COLOR_SLOT_COUNT - 1; mask += 1) {
      const used = ALL_SLOTS.filter((slot) => mask & (1 << slot))
      for (const preferred of [undefined, ...ALL_SLOTS]) {
        expect(used).not.toContain(nextColorSlot(used, preferred))
      }
    }
  })

  it('repeats the slots after all ten are used, from the lowest', () => {
    expect(nextColorSlot(ALL_SLOTS)).toBe(0)
    expect(nextColorSlot([...ALL_SLOTS, 0])).toBe(1)
    expect(nextColorSlot([...ALL_SLOTS, 0, 1, 2])).toBe(3)
  })

  it('takes the least used slot after ten', () => {
    expect(nextColorSlot([...ALL_SLOTS, 0, 1, 2, 4, 5, 6, 7, 8, 9])).toBe(3)
  })

  it('keeps the preferred slot after ten when it is among the least used', () => {
    expect(nextColorSlot(ALL_SLOTS, 6)).toBe(6)
    expect(nextColorSlot([...ALL_SLOTS, 6], 6)).toBe(0)
  })

  it('gives each of twenty-five categories in a row the slot the round before left', () => {
    const used: number[] = []
    for (let i = 0; i < 25; i += 1) used.push(nextColorSlot(used))

    expect(used).toEqual([...ALL_SLOTS, ...ALL_SLOTS, 0, 1, 2, 3, 4])
  })

  it('gives the same answer for the same slots in any order', () => {
    const used = [4, 0, 9, 4, 2, 7, 1, 3, 5, 6, 8, 0]
    const answer = nextColorSlot(used, 2)

    expect(nextColorSlot([...used].reverse(), 2)).toBe(answer)
    expect(nextColorSlot([...used].sort(), 2)).toBe(answer)
  })

  it('ignores slots that are not chosen yet', () => {
    expect(nextColorSlot([UNASSIGNED_COLOR_SLOT, 0])).toBe(1)
  })
})

describe('usedColorSlots', () => {
  it('leaves out Other and rows with no slot yet', () => {
    expect(
      usedColorSlots([
        { name: 'Food', colorSlot: 0 },
        { name: 'Other', colorSlot: 1 },
        { name: 'Pets', colorSlot: UNASSIGNED_COLOR_SLOT },
        { name: 'Dairy', colorSlot: 2 },
      ])
    ).toEqual([0, 2])
  })
})

describe('lookForNewCategory', () => {
  it('gives a known name its icon and its own slot', () => {
    expect(lookForNewCategory('Transport', [])).toEqual({ icon: 'car', colorSlot: CATEGORIES.travel.slot })
  })

  it('gives a known name the next free slot when its own is taken', () => {
    expect(lookForNewCategory('Transportation', [CATEGORIES.travel.slot])).toEqual({ icon: 'car', colorSlot: 0 })
  })

  it('gives an unknown name no icon (its letter) and the next free slot', () => {
    expect(lookForNewCategory('Pets', [0, 1])).toEqual({ icon: null, colorSlot: 2 })
  })
})

describe('looksForNewCategories', () => {
  it('gives each name a slot the ones before it did not take', () => {
    const looks = looksForNewCategories(['Pets', 'Dairy', 'Kids'], [0])

    expect(looks.map((look) => look.colorSlot)).toEqual([1, 2, 3])
  })

  it('gives the onboarding names eight different slots', () => {
    const names = [
      'Transportation',
      'Food',
      'Groceries',
      'Vegetables',
      'Fruits',
      'Utilities',
      'Entertainment',
      'Personal Care',
    ]
    const slots = looksForNewCategories(names, []).map((look) => look.colorSlot)

    expect(slots).toEqual([2, 0, 1, 9, 5, 3, 6, 4])
  })

  it('does not count Other as taking a slot', () => {
    const [, pets] = looksForNewCategories(['Other', 'Pets'], [])

    expect(pets.colorSlot).toBe(0)
  })
})

describe('planCategoryLooks', () => {
  function row(
    id: number,
    name: string,
    colorSlot = UNASSIGNED_COLOR_SLOT,
    icon: string | null = null
  ): StoredCategory {
    return { id, name, icon, colorSlot }
  }

  it('gives known names their own slot before unknown names take one', () => {
    const plan = planCategoryLooks([row(1, 'Pets'), row(2, 'Food'), row(3, 'Dairy'), row(4, 'Groceries')])

    expect(plan).toEqual([
      { id: 2, icon: 'utensils', colorSlot: 0 },
      { id: 4, icon: 'shopping-cart', colorSlot: 1 },
      { id: 1, icon: null, colorSlot: 2 },
      { id: 3, icon: null, colorSlot: 3 },
    ])
  })

  it('gives the first of two names that want the same slot that slot, by id', () => {
    const plan = planCategoryLooks([row(5, 'Food & dining'), row(2, 'Food')])

    expect(plan).toEqual([
      { id: 2, icon: 'utensils', colorSlot: 0 },
      { id: 5, icon: 'utensils', colorSlot: 1 },
    ])
  })

  it('leaves rows that have a look alone and counts their slots as taken', () => {
    const plan = planCategoryLooks([row(1, 'Pets', 0), row(2, 'Food')])

    expect(plan).toEqual([{ id: 2, icon: 'utensils', colorSlot: 1 }])
  })

  it('plans nothing when every row has a look', () => {
    expect(planCategoryLooks([row(1, 'Pets', 3), row(2, 'Food', 0, 'utensils')])).toEqual([])
  })

  it('gives no two rows the same slot while one is free, and repeats after ten', () => {
    const rows = Array.from({ length: 14 }, (_, i) => row(i + 1, `Custom ${i + 1}`))
    const slots = planCategoryLooks(rows).map((look) => look.colorSlot)

    expect(new Set(slots.slice(0, 10)).size).toBe(10)
    expect(slots.slice(10)).toEqual([0, 1, 2, 3])
  })

  it('gives the same plan for the same rows in any order', () => {
    const rows = [row(3, 'Dairy'), row(1, 'Transport'), row(2, 'Pets'), row(4, 'Other'), row(5, 'Bills', 3)]

    expect(planCategoryLooks([...rows].reverse())).toEqual(planCategoryLooks(rows))
  })
})

describe('newCategoryLook', () => {
  it('draws an unknown name by its letter on the next free slot, ignoring Other', () => {
    const looks = [
      { kind: 'icon', icon: Shapes, slot: 0 },
      { kind: 'letter', letter: 'P', slot: 1 },
      { kind: 'neutral', icon: Shapes },
    ] as const

    expect(newCategoryLook('dairy', looks)).toEqual({ kind: 'letter', letter: 'D', slot: 2 })
  })

  it('draws a known name with its icon', () => {
    expect(newCategoryLook('Transport', [])).toMatchObject({ kind: 'icon', slot: CATEGORIES.travel.slot })
  })
})
