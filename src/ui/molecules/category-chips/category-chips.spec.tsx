import { STORY_ENTRY_CATEGORIES, STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Car } from 'lucide-react-native'
import { CategoryChips } from './category-chips'
import * as stories from './category-chips.stories'

const {
  Playground,
  EachSelected,
  OwnCategories,
  Small,
  WithNew,
  NamingCloseMatch,
  NamingNew,
  NamingEmpty,
  Created,
  CreateFailed,
  TwelveWithNew,
  Search,
  SearchChosenNotRecent,
  SearchTyping,
  SearchEmpty,
  SearchCreateFailed,
} = composeStories(stories)

const PETS = { id: 40, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } } as const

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

  it('opens the rest from "All categories", last, when it shows only some', async () => {
    const onShowAll = jest.fn()
    await render(
      <Playground
        size='l'
        onShowAll={onShowAll}
      />
    )
    const buttons = screen.getAllByRole('button')
    expect(buttons.at(-1)).toHaveTextContent('All categories')
    expect(buttons.at(-1)).toHaveStyle({ minHeight: 44 })
    expect(buttons[0]).toHaveStyle({ minHeight: 44 })
    await fireEvent.press(buttons.at(-1)!)
    expect(onShowAll).toHaveBeenCalledTimes(1)
  })

  it('keeps small chips at a 44 dp touch target', async () => {
    await render(<Small />)

    const chip = screen.getAllByRole('button')[0]
    expect(chip.props.hitSlop).toEqual({ top: 7, bottom: 7, left: 0, right: 0 })
    expect(selected()).toHaveLength(1)
  })

  describe('+ New', () => {
    it('is the last chip, and only when categories can be made', async () => {
      await render(<WithNew />)
      const buttons = screen.getAllByRole('button')
      expect(buttons[buttons.length - 1].props.accessibilityLabel).toBe('New category')

      await render(<Small />)
      expect(screen.queryByRole('button', { name: 'New category' })).toBeNull()
    })

    it('opens the name field with four chips above it', async () => {
      await render(<WithNew />)

      await fireEvent.press(screen.getByRole('button', { name: 'New category' }))

      expect(screen.getByTestId('category-name-input')).toBeTruthy()
      expect(
        screen.getAllByRole('button').filter((b) => b.props.accessibilityState?.selected !== undefined)
      ).toHaveLength(4)
      expect(screen.queryByRole('button', { name: 'New category' })).toBeNull()
    })

    it('makes the category, chooses it at once and says it was added', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PETS)
      const onSelect = jest.fn()
      await render(
        <NamingNew
          onCreateCategory={onCreateCategory}
          onSelect={onSelect}
          selectedId={PETS.id}
        />
      )

      await fireEvent.press(screen.getByTestId('category-name-confirm'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pets')
      expect(onSelect).toHaveBeenCalledWith(PETS.id)
      expect(screen.getByRole('button', { name: 'Pets' })).toBeTruthy()
      expect(screen.getByText('Pets added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
    })

    it('offers a close match, and "Use" chooses it without making one', async () => {
      const onCreateCategory = jest.fn()
      const onSelect = jest.fn()
      await render(
        <NamingCloseMatch
          onCreateCategory={onCreateCategory}
          onSelect={onSelect}
        />
      )

      await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))

      expect(onCreateCategory).not.toHaveBeenCalled()
      expect(onSelect).toHaveBeenCalledWith(2)
      expect(screen.queryByTestId('category-name-input')).toBeNull()
    })

    it('chooses the existing category for its name in other capitals, and makes none', async () => {
      const onCreateCategory = jest.fn()
      const onSelect = jest.fn()
      await render(
        <NamingNew
          startNaming='groceries'
          onCreateCategory={onCreateCategory}
          onSelect={onSelect}
        />
      )

      await fireEvent.press(screen.getByTestId('category-name-confirm'))

      expect(onCreateCategory).not.toHaveBeenCalled()
      expect(onSelect).toHaveBeenCalledWith(2)
    })

    it('cannot save an empty name, and stops at 20 characters', async () => {
      await render(<NamingEmpty />)

      expect(screen.getByRole('button', { name: 'Create category' })).toBeDisabled()
      expect(screen.getByTestId('category-name-input').props.maxLength).toBe(20)
    })

    it('ends naming when a chip is chosen', async () => {
      const onSelect = jest.fn()
      await render(<NamingNew onSelect={onSelect} />)

      await fireEvent.press(screen.getByRole('button', { name: 'Transport' }))

      expect(onSelect).toHaveBeenCalledWith(3)
      expect(screen.queryByTestId('category-name-input')).toBeNull()
    })

    it('says so when the category cannot be made', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      const onSelect = jest.fn()
      await render(
        <NamingNew
          onCreateCategory={jest.fn().mockRejectedValue(new Error('disk full'))}
          onSelect={onSelect}
        />
      )

      await fireEvent.press(screen.getByTestId('category-name-confirm'))

      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('says so when the category could not be made', async () => {
      await render(<CreateFailed />)

      expect(screen.getByTestId('category-create-failed')).toBeTruthy()
      expect(screen.getByTestId('category-name-input')).toBeTruthy()
    })

    it('shows the made category chosen, with its line (68)', async () => {
      await render(<Created />)

      expect(selected()).toEqual(['Pets'])
      expect(screen.getByTestId('category-added')).toBeTruthy()
    })
  })

  describe('search, past 12 categories (71)', () => {
    const PET_CARE = {
      id: 14,
      name: 'Pet care',
      look: { kind: 'letter', letter: 'P', slot: 7 },
      expenseCount: 0,
    } as const

    function chipLabels() {
      return screen.getAllByRole('button').map((chip) => chip.props.accessibilityLabel)
    }

    it('shows every chip and "+ New" with 12 categories', async () => {
      await render(<TwelveWithNew />)
      expect(screen.getAllByRole('button')).toHaveLength(13)
      expect(screen.getByTestId('category-new')).toBeTruthy()
      expect(screen.queryByTestId('category-search')).toBeNull()
    })

    it('shows the four used most lately and "Search" in place of "+ New" with 13', async () => {
      await render(<Search />)
      expect(chipLabels()).toEqual(['Groceries', 'Food & dining', 'Transport', 'Bills', 'Search or add a category'])
      expect(screen.queryByTestId('category-new')).toBeNull()
      expect(selected()).toEqual(['Groceries'])
    })

    it('puts a chosen category not used lately first', async () => {
      await render(<SearchChosenNotRecent />)
      expect(chipLabels().slice(0, 4)).toEqual(['Personal care', 'Groceries', 'Food & dining', 'Transport'])
    })

    it('keeps the chips in place as one is chosen', async () => {
      await render(<Search />)
      await fireEvent.press(screen.getByTestId('category-3'))
      expect(selected()).toEqual(['Transport'])
      expect(chipLabels().slice(0, 4)).toEqual(['Groceries', 'Food & dining', 'Transport', 'Bills'])
    })

    it('keeps the chips in place when the last uses change under them', async () => {
      const chips = (categories = STORY_SEARCH_CATEGORIES) => (
        <CategoryChips
          categories={categories}
          selectedId={2}
          onSelect={jest.fn()}
          onCreateCategory={jest.fn()}
        />
      )
      await render(chips())
      const before = chipLabels()

      // Pets was used just now: the expense saved from the card before.
      await screen.rerender(
        chips(STORY_SEARCH_CATEGORIES.map((c) => (c.name === 'Pets' ? { ...c, lastUsed: Date.UTC(2027, 0, 1) } : c)))
      )

      expect(chipLabels()).toEqual(before)
    })

    it('keeps a chosen category not used lately in its place when another chip is chosen', async () => {
      await render(<SearchChosenNotRecent />)
      const before = chipLabels()
      await fireEvent.press(screen.getByTestId('category-2'))
      expect(selected()).toEqual(['Groceries'])
      expect(chipLabels()).toEqual(before)
    })

    it('opens the search from "Search", with nothing listed until a letter is typed', async () => {
      await render(<Search />)
      await fireEvent.press(screen.getByTestId('category-search'))
      expect(screen.getByTestId('category-find-input')).toBeTruthy()
      expect(screen.queryByTestId('category-search')).toBeNull()
      expect(screen.queryByText('Recent')).toBeNull()
      await fireEvent.changeText(screen.getByTestId('category-find-input'), 'Pet care')
      expect(screen.getByText('Create “Pet care”')).toBeTruthy()
      expect(screen.getByTestId('category-find-option-12')).toBeTruthy()
    })

    it('lists three close matches at most under the card', async () => {
      const shops = Array.from({ length: 13 }, (_, index) => ({
        id: index + 1,
        name: `Shop ${index + 1}`,
        look: PETS.look,
      }))
      await render(
        <CategoryChips
          categories={shops}
          selectedId={1}
          onSelect={jest.fn()}
          onCreateCategory={jest.fn()}
          startQuery='shop'
        />
      )
      expect(screen.getAllByRole('radio')).toHaveLength(3)
    })

    it('chooses a close match and closes the search', async () => {
      await render(<SearchTyping />)
      await fireEvent.press(screen.getByTestId('category-find-option-12'))
      expect(selected()).toEqual(['Pets'])
      expect(screen.queryByTestId('category-find-input')).toBeNull()
      expect(screen.getByTestId('category-search')).toBeTruthy()
    })

    it('ends the search when a chip is tapped', async () => {
      await render(<SearchTyping />)
      await fireEvent.press(screen.getByTestId('category-1'))
      expect(screen.queryByTestId('category-find-input')).toBeNull()
    })

    it('makes the category from Create as ✓ does: chosen first, with its line', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PET_CARE)
      await render(<SearchTyping onCreateCategory={onCreateCategory} />)

      await fireEvent.press(screen.getByTestId('category-find-create'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pet care')
      expect(selected()).toEqual(['Pet care'])
      expect(chipLabels()[0]).toBe('Pet care')
      expect(screen.getByTestId('category-added')).toBeTruthy()
      expect(screen.queryByTestId('category-find-input')).toBeNull()
    })

    it('never offers a name a category has as Create', async () => {
      await render(<SearchEmpty />)
      await fireEvent.changeText(screen.getByTestId('category-find-input'), 'pets')
      expect(screen.queryByTestId('category-find-create')).toBeNull()
    })

    it('says so when the category could not be made, and keeps the search', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      await render(<SearchTyping onCreateCategory={jest.fn().mockRejectedValue(new Error('disk full'))} />)
      await fireEvent.press(screen.getByTestId('category-find-create'))
      expect(screen.getByText('Rose couldn’t add the category. Try again.')).toBeTruthy()
      expect(screen.getByTestId('category-find-input').props.value).toBe('Pet care')
    })

    it('shows the failed line in its story', async () => {
      await render(<SearchCreateFailed />)
      expect(screen.getByTestId('category-create-failed')).toBeTruthy()
    })

    it('drops the failed line once a category is chosen', async () => {
      await render(<SearchCreateFailed />)
      await fireEvent.press(screen.getByTestId('category-find-option-12'))
      expect(screen.queryByTestId('category-create-failed')).toBeNull()
    })

    it('keeps every chip when "+ New" makes the thirteenth', async () => {
      await render(<TwelveWithNew onCreateCategory={jest.fn().mockResolvedValue(PET_CARE)} />)
      await fireEvent.press(screen.getByTestId('category-new'))
      await fireEvent.changeText(screen.getByTestId('category-name-input'), 'Pet care')
      await fireEvent.press(screen.getByTestId('category-name-confirm'))
      expect(screen.queryByTestId('category-search')).toBeNull()
      expect(screen.getByTestId('category-14')).toBeTruthy()
      expect(screen.getByTestId('category-1')).toBeTruthy()
    })

    it('keeps every chip past 12 without "+ New", as manual entry has', async () => {
      await render(
        <CategoryChips
          categories={STORY_SEARCH_CATEGORIES}
          selectedId={1}
          onSelect={jest.fn()}
        />
      )
      expect(screen.getAllByRole('button')).toHaveLength(13)
    })
  })
})
