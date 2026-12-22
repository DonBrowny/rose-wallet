// The standard month with a thirteenth category, so every picker with "+ New" is the search (#124).
import type { Seed } from '../seed-types'
import { standard } from './standard'

const { categories, ...rest } = typeof standard.data === 'function' ? standard.data(new Date()) : standard.data

export const manyCategories: Seed = {
  ...standard,
  name: 'many-categories',
  description: 'The standard seed with a 13th category, Personal care: pickers show the search.',
  data: { ...rest, categories: [...categories, { id: 13, name: 'Personal care', look: { icon: null, slot: 1 } }] },
}
