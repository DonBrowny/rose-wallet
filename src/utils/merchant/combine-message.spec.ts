import { combineQuestion, type CombineInput } from './combine-message'

const NAMES: Record<number, string> = { 1: 'Food & dining', 2: 'Groceries' }

function ask({
  kept = {},
  removed = {},
  isRename,
}: {
  kept?: Partial<CombineInput['kept']>
  removed?: Partial<CombineInput['removed']>
  isRename?: boolean
} = {}) {
  return combineQuestion({
    kept: { name: 'Swiggy', setting: 'automatic', ...kept },
    removed: { name: 'INSTAMART', count: 12, setting: 'automatic', ...removed },
    categoryName: (id) => NAMES[id],
    isRename,
  })
}

describe('combineQuestion', () => {
  it('says which merchant stays, what moves and that it is for good', () => {
    expect(ask()).toEqual({
      title: 'Combine INSTAMART into Swiggy?',
      message:
        'Its 12 expenses move to Swiggy and keep their categories. New spends from both go to Swiggy. This can’t be undone.',
    })
  })

  it.each([
    [0, 'It has no expenses to move.'],
    [1, 'Its 1 expense moves to Swiggy and keeps its category.'],
    [123456, 'Its 1,23,456 expenses move to Swiggy and keep their categories.'],
  ])('counts %d', (count, sentence) => {
    expect(ask({ removed: { count } }).message.startsWith(sentence)).toBe(true)
  })

  it.each<[string, CombineInput['kept']['setting'], CombineInput['kept']['setting'], string]>([
    [
      'the category of the one that stays',
      { categoryId: 1 },
      'automatic',
      'New spends from both go to Swiggy, under Food & dining. This',
    ],
    [
      'the same category once',
      { categoryId: 1 },
      { categoryId: 1 },
      'New spends from both go to Swiggy, under Food & dining. This',
    ],
    ['Always ask', 'always-ask', 'always-ask', 'go to Swiggy, and Rose always asks about them. This'],
    [
      'what it takes over from the other',
      'automatic',
      { categoryId: 2 },
      'go to Swiggy, under Groceries, as you set for it. This',
    ],
    [
      'Always ask, taken over',
      'automatic',
      'always-ask',
      'go to Swiggy, and Rose always asks about them, as you set for it. This',
    ],
    [
      'the category that is dropped',
      'always-ask',
      { categoryId: 2 },
      'asks about them. Its own setting, Groceries, is dropped. This',
    ],
    [
      'that Always ask is dropped',
      { categoryId: 1 },
      'always-ask',
      'under Food & dining. Its own setting, Always ask, is dropped. This',
    ],
  ])('says %s', (_, kept, removed, part) => {
    expect(ask({ kept: { setting: kept }, removed: { setting: removed } }).message).toContain(part)
  })

  it('says after a rename who has the name', () => {
    expect(ask({ kept: { name: 'Instamart' }, isRename: true })).toEqual({
      title: 'Combine with INSTAMART?',
      message:
        'Another merchant is already named INSTAMART. Its 12 expenses move here and keep their categories. New spends from both go to Instamart. This can’t be undone.',
    })
    expect(ask({ kept: { name: 'Bundl' }, removed: { name: 'Swiggy' }, isRename: true }).message).toMatch(
      /^Bundl is already another name of Swiggy\. Its 12 expenses move here/
    )
  })
})
