import { categoryKind } from './category-kind'

describe('categoryKind', () => {
  it.each(['Food & dining', 'groceries', 'Transportation', 'Personal care', 'Rent and home'])(
    '%s is built in',
    (name) => {
      expect(categoryKind(name)).toBe('builtIn')
    }
  )

  it.each(['Pets', 'Gym', 'Dairy'])('%s is yours', (name) => {
    expect(categoryKind(name)).toBe('yours')
  })

  it.each(['Other', 'other', 'Uncategorized'])('%s is fixed', (name) => {
    expect(categoryKind(name)).toBe('fixed')
  })
})
