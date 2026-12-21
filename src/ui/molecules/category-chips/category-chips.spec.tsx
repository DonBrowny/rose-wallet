import { STORY_ENTRY_CATEGORIES } from '@/gallery/story-categories'
import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Car } from 'lucide-react-native'
import { CategoryChips } from './category-chips'
import * as stories from './category-chips.stories'

const { Playground, EachSelected, OwnCategories, Small } = composeStories(stories)

const selected = () => screen.getAllByRole('button', { selected: true }).map((chip) => chip.props.accessibilityLabel)

describe('CategoryChips', () => {
  it('shows the categories in order, with the chosen one selected', async () => {
    await render(
      <CategoryChips
        categories={STORY_ENTRY_CATEGORIES}
        selectedId={2}
        onSelect={jest.fn()}
      />
    )

    expect(screen.getByRole('header', { name: 'Category' })).toBeTruthy()
    expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityLabel)).toEqual([
      'Food & dining',
      'Transport',
      'Groceries',
      'Bills',
      'Entertainment',
      'Health',
    ])
    expect(selected()).toEqual(['Transport'])
    expect(getIcon(Car)).toBeTruthy()
  })

  it('says which category was tapped', async () => {
    const onSelect = jest.fn()
    await render(
      <CategoryChips
        categories={STORY_ENTRY_CATEGORIES}
        selectedId={1}
        onSelect={onSelect}
      />
    )

    await fireEvent.press(screen.getByTestId('category-3'))

    expect(onSelect).toHaveBeenCalledWith(3)
  })

  it('picks a category in the story', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByText('Bills'))
    expect(selected()).toEqual(['Bills'])
  })

  it('selects each category once in the EachSelected story', async () => {
    await render(<EachSelected />)
    expect(selected()).toEqual(STORY_ENTRY_CATEGORIES.map((category) => category.name))
  })

  it("shows the letter of the user's own categories", async () => {
    await render(<OwnCategories />)
    expect(screen.getAllByText('P', { includeHiddenElements: true })).toHaveLength(2)
    expect(selected()).toEqual(['Pets', 'Weekend trips with the whole family and friends from college'])
  })

  it('keeps small chips at a 44 dp touch target', async () => {
    await render(<Small />)

    const chip = screen.getAllByRole('button')[0]
    expect(chip.props.hitSlop).toEqual({ top: 7, bottom: 7, left: 0, right: 0 })
    expect(selected()).toHaveLength(1)
  })
})
