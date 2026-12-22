import { STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Check, Plus } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { CategorySearch } from './category-search'
import * as stories from './category-search.stories'

const {
  Playground,
  Recent,
  RecentChosen,
  Typing,
  ExactName,
  KnownName,
  NoMatch,
  NothingFound,
  WithoutCreate,
  WithoutRecent,
  Narrow,
} = composeStories(stories)

// Icons are hidden from TalkBack: the row's label says it is chosen.
const HIDDEN = { includeHiddenElements: true }

function labels(): string[] {
  return screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)
}

describe('CategorySearch', () => {
  it('lists the five used most lately before typing, the chosen one first with a check', async () => {
    await render(<Recent />)
    expect(screen.getByText('Recent')).toBeTruthy()
    expect(labels()).toEqual([
      'Other, Built in · 31 expenses',
      'Groceries, Built in · 61 expenses',
      'Food & dining, Built in · 84 expenses',
      'Transport, Built in · 52 expenses',
      'Bills, Built in · 18 expenses',
    ])
    expect(screen.getByTestId('category-search-option-11').props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByTestId('category-search-option-11-check', HIDDEN)).toBeTruthy()
    expect(screen.queryByTestId('category-search-option-2-check', HIDDEN)).toBeNull()
    expect(screen.queryByTestId('category-search-clear')).toBeNull()
  })

  it('keeps a chosen recent one in its place', async () => {
    await render(<RecentChosen />)
    expect(labels()[2]).toBe('Transport, Built in · 52 expenses')
    expect(screen.getByTestId('category-search-option-3-check', HIDDEN)).toBeTruthy()
  })

  it('offers Create first while typing, then the close matches with their expenses (71)', async () => {
    await render(<Typing />)
    expect(screen.getByText('Create “Pet care”')).toBeTruthy()
    expect(screen.getByText('New category · gets a letter and a free colour')).toBeTruthy()
    expect(getIcon(Plus).props.stroke).toBe(light.colors.brandLink)
    expect(screen.getByText('Close matches')).toBeTruthy()
    expect(labels()).toEqual(['Pets, Your category · 1 expense', 'Personal care, Built in · 12 expenses'])
    expect(screen.queryByText('Recent')).toBeNull()
  })

  it('draws Create in brandLink and its tile with a dashed brandEdge edge', async () => {
    await render(<Typing />)
    const label = screen.getByText('Create “Pet care”')
    expect(StyleSheet.flatten(label.props.style).color).toBe(light.colors.brandLink)
    expect(StyleSheet.flatten(screen.getByTestId('category-search-create-tile', HIDDEN).props.style)).toMatchObject({
      borderStyle: 'dashed',
      borderColor: light.colors.brandEdge,
    })
  })

  it('never offers a name a category has as Create; that category comes first', async () => {
    await render(<ExactName />)
    expect(screen.queryByTestId('category-search-create')).toBeNull()
    expect(labels()[0]).toBe('Pets, Your category · 1 expense')
  })

  it('says a known name gets its icon', async () => {
    await render(<KnownName />)
    expect(screen.getByText('New category · gets its icon and a free colour')).toBeTruthy()
  })

  it('offers only Create when nothing is close', async () => {
    await render(<NoMatch />)
    expect(screen.getByTestId('category-search-create')).toBeTruthy()
    expect(screen.queryByText('Close matches')).toBeNull()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('says so when nothing matches and nothing can be made', async () => {
    await render(<NothingFound />)
    expect(screen.getByText('No category matches “Uncategorized”.')).toBeTruthy()
  })

  it('offers nothing to create without onCreate', async () => {
    await render(<WithoutCreate />)
    expect(screen.queryByTestId('category-search-create')).toBeNull()
    expect(labels()).toHaveLength(2)
  })

  it('shows nothing under the field before typing when the recent ones are off', async () => {
    await render(<WithoutRecent />)
    expect(screen.queryByText('Recent')).toBeNull()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('lists no more than `rows`', async () => {
    await render(<Recent rows={3} />)
    expect(labels()).toHaveLength(3)
  })

  it('chooses a category, creates a name, and clears the field', async () => {
    const onChoose = jest.fn()
    const onCreate = jest.fn()
    const onChangeQuery = jest.fn()
    await render(
      <Typing
        onChoose={onChoose}
        onCreate={onCreate}
        onChangeQuery={onChangeQuery}
      />
    )

    await fireEvent.press(screen.getByTestId('category-search-option-12'))
    expect(onChoose).toHaveBeenCalledWith(12)
    await fireEvent.press(screen.getByTestId('category-search-create'))
    expect(onCreate).toHaveBeenCalledWith('Pet care')
    await fireEvent.press(screen.getByTestId('category-search-clear'))
    expect(onChangeQuery).toHaveBeenCalledWith('')
    await fireEvent.changeText(screen.getByTestId('category-search-input'), 'Pet')
    expect(onChangeQuery).toHaveBeenCalledWith('Pet')
  })

  it('creates the name on the keyboard’s Done, or chooses the category with that name', async () => {
    const onChoose = jest.fn()
    const onCreate = jest.fn()
    await render(
      <Typing
        onChoose={onChoose}
        onCreate={onCreate}
      />
    )
    await fireEvent(screen.getByTestId('category-search-input'), 'submitEditing')
    expect(onCreate).toHaveBeenCalledWith('Pet care')

    await render(
      <ExactName
        onChoose={onChoose}
        onCreate={onCreate}
      />
    )
    await fireEvent(screen.getByTestId('category-search-input'), 'submitEditing')
    expect(onChoose).toHaveBeenCalledWith(12)
    expect(onCreate).toHaveBeenCalledTimes(1)
  })

  it('names the field and holds 20 characters', async () => {
    await render(<Recent />)
    const input = screen.getByTestId('category-search-input')
    expect(input.props.accessibilityLabel).toBe('Search or add a category')
    expect(input.props.placeholder).toBe('Search or add a category')
    expect(input.props.maxLength).toBe(20)
  })

  it('names a category without a count by its kind only', async () => {
    await render(
      <CategorySearch
        query=''
        onChangeQuery={() => {}}
        categories={[{ ...STORY_SEARCH_CATEGORIES[11], expenseCount: undefined }]}
        selectedId={null}
        onChoose={() => {}}
      />
    )
    expect(labels()).toEqual(['Pets, Your category'])
    expect(screen.queryByTestId('category-search-option-12-check', HIDDEN)).toBeNull()
  })

  it('updates as the Playground is used', async () => {
    await render(<Playground />)
    await fireEvent.changeText(screen.getByTestId('category-search-input'), 'Zoo')
    await fireEvent.press(screen.getByTestId('category-search-create'))
    expect(screen.getByTestId('category-search-input').props.value).toBe('')
    expect(labels()[0]).toBe('Zoo, Your category')
    expect(getIcon(Check)).toBeTruthy()
  })

  it('renders the narrow story with the long name in both states', async () => {
    await render(<Narrow />)
    expect(
      screen.getAllByRole('radio', { name: 'Kids school uniforms, Your category · 12,345 expenses' })
    ).toHaveLength(2)
    expect(screen.getByText('Create “Kids school uniform”')).toBeTruthy()
  })
})
