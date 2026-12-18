import { readGalleryLink, selectionForLink, storyRenderedTestId } from './gallery-link'

const themeNames = ['light', 'dark', 'extraDark'] as const
const stories = new Set(['atoms-button--kinds', 'organisms-budgetinput--empty'])
const context = { themeNames, storyExists: (storyId: string) => stories.has(storyId) }

describe('readGalleryLink', () => {
  it('reads nothing from a plain gallery link', () => {
    expect(readGalleryLink({}, context)).toEqual({ problems: [] })
  })

  it('reads a known story and theme', () => {
    expect(readGalleryLink({ story: 'atoms-button--kinds', theme: 'extraDark' }, context)).toEqual({
      storyId: 'atoms-button--kinds',
      theme: 'extraDark',
      problems: [],
    })
  })

  it('reads a story without a theme, and a theme without a story', () => {
    expect(readGalleryLink({ story: 'atoms-button--kinds' }, context)).toEqual({
      storyId: 'atoms-button--kinds',
      problems: [],
    })
    expect(readGalleryLink({ theme: 'dark' }, context)).toEqual({ theme: 'dark', problems: [] })
  })

  it('takes the last value of a repeated param', () => {
    expect(readGalleryLink({ story: ['atoms-button--kinds', 'organisms-budgetinput--empty'] }, context)).toEqual({
      storyId: 'organisms-budgetinput--empty',
      problems: [],
    })
  })

  it('ignores empty and blank values', () => {
    expect(readGalleryLink({ story: '', theme: '  ' }, context)).toEqual({ problems: [] })
    expect(readGalleryLink({ story: [] }, context)).toEqual({ problems: [] })
  })

  it('trims spaces around a value', () => {
    expect(readGalleryLink({ story: ' atoms-button--kinds ', theme: 'dark ' }, context)).toEqual({
      storyId: 'atoms-button--kinds',
      theme: 'dark',
      problems: [],
    })
  })

  it('names an unknown story and keeps a known theme', () => {
    const link = readGalleryLink({ story: 'atoms-button--nope', theme: 'dark' }, context)

    expect(link.storyId).toBeUndefined()
    expect(link.theme).toBe('dark')
    expect(link.problems).toEqual([
      'No story with the ID "atoms-button--nope". List the IDs with: pnpm gallery:stories',
    ])
  })

  it('names an unknown theme, lists the themes, and keeps a known story', () => {
    const link = readGalleryLink({ story: 'atoms-button--kinds', theme: 'Dark' }, context)

    expect(link.storyId).toBe('atoms-button--kinds')
    expect(link.theme).toBeUndefined()
    expect(link.problems).toEqual(['No theme named "Dark". Themes: light, dark, extraDark.'])
  })

  it('names both problems when neither is known', () => {
    expect(readGalleryLink({ story: 'x', theme: 'y' }, context).problems).toHaveLength(2)
  })
})

describe('selectionForLink', () => {
  it('selects nothing for a link without a known story or theme', () => {
    expect(selectionForLink({ problems: [] })).toBeUndefined()
    expect(selectionForLink({ problems: ['No story with the ID "x".'] })).toBeUndefined()
  })

  it('opens the linked story', () => {
    expect(selectionForLink({ storyId: 'atoms-button--kinds', problems: [] })).toEqual({
      key: 'atoms-button--kinds|',
      initialStoryId: 'atoms-button--kinds',
    })
  })

  it('reopens the last story for a link with only a theme', () => {
    expect(selectionForLink({ theme: 'dark', problems: [] })).toEqual({ key: '|dark', initialStoryId: undefined })
  })

  it('gives each story and theme pair its own key, so back-to-back links each mount Storybook again', () => {
    const keys = [
      selectionForLink({ storyId: 'atoms-button--kinds', theme: 'light', problems: [] })?.key,
      selectionForLink({ storyId: 'atoms-button--kinds', theme: 'dark', problems: [] })?.key,
      selectionForLink({ storyId: 'organisms-budgetinput--empty', theme: 'dark', problems: [] })?.key,
      selectionForLink({ storyId: 'organisms-budgetinput--empty', problems: [] })?.key,
    ]

    expect(new Set(keys).size).toBe(keys.length)
  })

  it('gives the same link the same key', () => {
    const link = { storyId: 'atoms-button--kinds', theme: 'dark', problems: [] }

    expect(selectionForLink(link)?.key).toBe(selectionForLink({ ...link })?.key)
  })
})

describe('storyRenderedTestId', () => {
  it('names the story and the theme', () => {
    expect(storyRenderedTestId('atoms-button--kinds', 'extraDark')).toBe('gallery-story:atoms-button--kinds:extraDark')
  })
})
