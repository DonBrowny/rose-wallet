import { UNASSIGNED_COLOR_SLOT } from '@/db/schema'
import { builtInLook, isNeutralCategoryName } from './built-in-look'
import { categoryLook, lookSlot, type CategoryLook } from './category-look'
import type { CategoryIconKey } from './category-icons'

/** How many colour slots the themes have (theme.categories). */
export const COLOR_SLOT_COUNT = 10

/**
 * The colour slot for a new category, given the slots the other categories have.
 *
 * The slot used by the fewest categories wins: while a slot is free, a free one; after all ten are
 * taken, the slots repeat, least used first. Among slots used equally often, `preferred` (a known
 * name's own slot) wins, then the lowest. So two categories never share a slot while one is free,
 * and the same slots always give the same answer.
 */
export function nextColorSlot(usedSlots: readonly number[], preferred?: number | null): number {
  const counts = new Array<number>(COLOR_SLOT_COUNT).fill(0)
  for (const slot of usedSlots) {
    if (Number.isInteger(slot) && slot >= 0) counts[slot % COLOR_SLOT_COUNT] += 1
  }
  const fewest = Math.min(...counts)
  if (preferred != null && counts[preferred] === fewest) return preferred
  return counts.indexOf(fewest)
}

export interface CategoryLookRow {
  name: string
  colorSlot: number
}

/**
 * The slots that count as taken: every chosen slot but Other's, which is drawn neutral and so leaves
 * its slot to the others.
 */
export function usedColorSlots(rows: readonly CategoryLookRow[]): number[] {
  return rows
    .filter((row) => row.colorSlot !== UNASSIGNED_COLOR_SLOT && !isNeutralCategoryName(row.name))
    .map((row) => row.colorSlot)
}

export interface NewCategoryLook {
  icon: CategoryIconKey | null
  colorSlot: number
}

/** The icon and slot of a new category: a known name's icon, or null for its letter, on the next slot. */
export function lookForNewCategory(name: string, usedSlots: readonly number[]): NewCategoryLook {
  const builtIn = builtInLook(name)
  return { icon: builtIn?.icon ?? null, colorSlot: nextColorSlot(usedSlots, builtIn?.slot) }
}

/**
 * Looks for several new categories, one after the other, each counting the slots the ones before it
 * took. The order of `names` decides who gets a slot first.
 */
export function looksForNewCategories(names: readonly string[], usedSlots: readonly number[]): NewCategoryLook[] {
  const used = [...usedSlots]
  return names.map((name) => {
    const look = lookForNewCategory(name, used)
    if (!isNeutralCategoryName(name)) used.push(look.colorSlot)
    return look
  })
}

export interface StoredCategory extends CategoryLookRow {
  id: number
  icon: string | null
}

export interface CategoryLookUpdate extends NewCategoryLook {
  id: number
}

/**
 * The looks to give the categories that have none yet (colorSlot UNASSIGNED_COLOR_SLOT), for the
 * migration that adds the look to existing rows. Categories with a built-in look go first, so they get
 * their own slot before a name the app does not know takes it; within each group, by id. Rows that
 * have a look keep it and count as taken.
 */
export function planCategoryLooks(rows: readonly StoredCategory[]): CategoryLookUpdate[] {
  const pending = rows
    .filter((row) => row.colorSlot === UNASSIGNED_COLOR_SLOT)
    .sort((a, b) => Number(builtInLook(b.name) != null) - Number(builtInLook(a.name) != null) || a.id - b.id)
  const looks = looksForNewCategories(
    pending.map((row) => row.name),
    usedColorSlots(rows)
  )
  return pending.map((row, index) => ({ id: row.id, ...looks[index] }))
}

/**
 * How a category with this name would be drawn if it were made now, next to categories drawn with `looks`: its letter
 * (or a known name's icon) on the next free slot. For the preview before it is made (70).
 */
export function newCategoryLook(name: string, looks: readonly CategoryLook[]): CategoryLook {
  const used = looks.map(lookSlot).filter((slot): slot is number => slot !== null)
  const { icon, colorSlot } = lookForNewCategory(name, used)
  return categoryLook({ name, icon, colorSlot })
}
