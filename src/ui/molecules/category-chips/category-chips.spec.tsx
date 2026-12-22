import { STORY_ENTRY_CATEGORIES } from '@/gallery/story-categories'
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
})
