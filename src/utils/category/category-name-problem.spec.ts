import { categoryNameProblem } from './category-name-problem'

const OTHERS = ['Groceries', 'Food & dining']

describe('categoryNameProblem', () => {
  it('accepts a new name', () => {
    expect(categoryNameProblem('  Pets ', OTHERS)).toBeNull()
  })

  it('refuses an empty name and one over 20 characters', () => {
    expect(categoryNameProblem('   ', OTHERS)).toEqual({ kind: 'empty' })
    expect(categoryNameProblem('x'.repeat(21), OTHERS)).toEqual({ kind: 'tooLong' })
  })

  it('refuses another category’s name in any capitals and spacing', () => {
    expect(categoryNameProblem('GROCERIES', OTHERS)).toEqual({ kind: 'taken', takenBy: 'Groceries' })
    expect(categoryNameProblem('food and dining', OTHERS)).toEqual({ kind: 'taken', takenBy: 'Food & dining' })
  })

  it('refuses Other and Uncategorized, which Rose keeps', () => {
    expect(categoryNameProblem('other', [])).toEqual({ kind: 'reserved' })
    expect(categoryNameProblem('Uncategorised', [])).toEqual({ kind: 'reserved' })
  })

  it('always accepts the name a category has now, however long or shared', () => {
    const long = 'Weekend trips with family'
    expect(categoryNameProblem(long, OTHERS, long)).toBeNull()
    expect(categoryNameProblem('Groceries ', OTHERS, 'Groceries')).toBeNull()
    expect(categoryNameProblem('GROCERIES', OTHERS, 'Groceries')).toEqual({ kind: 'taken', takenBy: 'Groceries' })
  })
})
