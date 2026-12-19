import { DEFAULT_CATEGORIES } from '@/constants/categories'
import { Category } from '@/db/schema'
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { QuickCategoryChips } from './quick-category-chips'

describe('QuickCategoryChips', () => {
  const mockOnSelectCategory = jest.fn()
  const mockOnEditPress = jest.fn()

  const mockCategories: Category[] = [
    { id: 1, name: 'Food', parentId: null, isFavorite: true, icon: 'utensils', colorSlot: 0 },
    { id: 2, name: 'Transport', parentId: null, isFavorite: true, icon: 'car', colorSlot: 2 },
    { id: 3, name: 'Utilities', parentId: null, isFavorite: true, icon: 'zap', colorSlot: 3 },
    { id: 4, name: 'Entertainment', parentId: null, isFavorite: true, icon: 'clapperboard', colorSlot: 6 },
  ]

  beforeEach(() => {
    mockOnSelectCategory.mockClear()
    mockOnEditPress.mockClear()
  })

  it('renders all category chips', async () => {
    const { getByText } = await render(
      <QuickCategoryChips
        categories={mockCategories}
        selectedCategory=''
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
      />
    )

    expect(getByText('Food')).toBeTruthy()
    expect(getByText('Transport')).toBeTruthy()
    expect(getByText('Utilities')).toBeTruthy()
    expect(getByText('Entertainment')).toBeTruthy()
  })

  it('calls onSelectCategory when a chip is pressed', async () => {
    const { getByText } = await render(
      <QuickCategoryChips
        categories={mockCategories}
        selectedCategory=''
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
      />
    )

    await fireEvent.press(getByText('Food'))
    expect(mockOnSelectCategory).toHaveBeenCalledWith('Food')
  })

  it('calls onEditPress when edit button is pressed', async () => {
    const { getByLabelText } = await render(
      <QuickCategoryChips
        categories={mockCategories}
        selectedCategory=''
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
      />
    )

    await fireEvent.press(getByLabelText('Edit quick categories'))
    expect(mockOnEditPress).toHaveBeenCalledTimes(1)
  })

  it('returns null when loading', async () => {
    const { queryByText } = await render(
      <QuickCategoryChips
        categories={mockCategories}
        selectedCategory=''
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
        isLoading
      />
    )

    expect(queryByText('Food')).toBeNull()
  })

  it('shows default categories when categories array is empty', async () => {
    const { getByText } = await render(
      <QuickCategoryChips
        categories={[]}
        selectedCategory=''
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
      />
    )

    DEFAULT_CATEGORIES.forEach((category) => {
      expect(getByText(category)).toBeTruthy()
    })
  })

  it('selects category matching selectedCategory prop', async () => {
    const { getByText } = await render(
      <QuickCategoryChips
        categories={mockCategories}
        selectedCategory='Food'
        onSelectCategory={mockOnSelectCategory}
        onEditPress={mockOnEditPress}
      />
    )

    const foodChip = getByText('Food')
    expect(foodChip).toBeTruthy()
  })
})
