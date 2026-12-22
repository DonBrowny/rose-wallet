import { closeCategoryMatch, sameCategoryName } from './close-category-match'

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills', 'Shopping', 'Health', 'Pets', 'Other']

describe('closeCategoryMatch', () => {
  it.each([
    ['groceries', 'Groceries'],
    ['GROCERIES', 'Groceries'],
    ['  Groceries ', 'Groceries'],
    ['food and dining', 'Food & dining'],
    ['Food&Dining', 'Food & dining'],
  ])('offers %p as the same name as %p', (typed, name) => {
    expect(closeCategoryMatch(typed, NAMES)).toEqual({ name, exact: true })
  })

  it.each([
    ['Grocery', 'Groceries'],
    ['Groc', 'Groceries'],
    ['Grocries', 'Groceries'],
    ['Trans', 'Transport'],
    ['Bill', 'Bills'],
    ['Pet', 'Pets'],
    ['Helth', 'Health'],
  ])('offers %p as close to %p', (typed, name) => {
    expect(closeCategoryMatch(typed, NAMES)).toEqual({ name, exact: false })
  })

  it.each(['Dairy', 'Stationery', 'Petrol', 'Gym', 'Fo', ''])('finds nothing close to %p', (typed) => {
    expect(closeCategoryMatch(typed, NAMES)).toBeNull()
  })

  it('prefers the same name to a close one', () => {
    expect(closeCategoryMatch('pets', ['Pet', 'Pets'])).toEqual({ name: 'Pets', exact: true })
  })

  it('prefers the closest name, then the first', () => {
    expect(closeCategoryMatch('Shopp', ['Shopping', 'Shops'])).toEqual({ name: 'Shops', exact: false })
    expect(closeCategoryMatch('Car', ['Cars', 'Card'])).toEqual({ name: 'Cars', exact: false })
  })

  it('finds nothing in an empty list', () => {
    expect(closeCategoryMatch('Groceries', [])).toBeNull()
  })
})

describe('sameCategoryName', () => {
  it('ignores capitals, spacing and punctuation', () => {
    expect(sameCategoryName('Rent & Home', 'rent and home')).toBe(true)
    expect(sameCategoryName('Pets', 'Pet')).toBe(false)
  })

  it('never matches an empty name', () => {
    expect(sameCategoryName(' ', '')).toBe(false)
  })

  it('keeps vowel signs: दवा (medicine) is not दावा (claim)', () => {
    expect(sameCategoryName('दवा', 'दावा')).toBe(false)
    expect(closeCategoryMatch('दवा', ['दावा'])).not.toEqual({ name: 'दावा', exact: true })
    expect(sameCategoryName('दवा', 'दवा')).toBe(true)
  })

  it('reads the same text in either Unicode form as the same name', () => {
    expect(sameCategoryName('Cafe\u0301', 'Caf\u00e9')).toBe(true)
  })

  it('compares a name with no letters or digits as it is', () => {
    expect(sameCategoryName('🐶', '🐶')).toBe(true)
    expect(sameCategoryName('🐶', '🐱')).toBe(false)
    expect(closeCategoryMatch('🐶', ['🐶'])).toEqual({ name: '🐶', exact: true })
  })
})
