import { MAX_CATEGORIES } from '@/constants/categories'
import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { EditQuickCategories } from './edit-quick-categories'

describe('EditQuickCategories', () => {
  const mockOnClose = jest.fn()
  const mockOnSave = jest.fn()
  const defaultCategories = ['Food', 'Transportation', 'Groceries', 'Utilities']

  beforeEach(() => {
    mockOnClose.mockClear()
    mockOnSave.mockClear()
  })

  it('renders when visible', async () => {
    const { getByTestId } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={defaultCategories}
      />
    )

    expect(getByTestId('edit-quick-categories')).toBeTruthy()
  })

  it('renders current categories as chips', async () => {
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={defaultCategories}
      />
    )

    defaultCategories.forEach((category) => {
      expect(getByText(category)).toBeTruthy()
    })
  })

  it('shows current categories as selected', async () => {
    const currentCategories = ['Food', 'Transportation']
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={currentCategories}
      />
    )

    expect(getByText(`${currentCategories.length} of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })

  it('allows selecting a category', async () => {
    const currentCategories = ['Food', 'Transportation']
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={currentCategories}
      />
    )

    // Deselect one first to have room to select
    await fireEvent.press(getByText('Food'))
    expect(getByText(`1 of ${MAX_CATEGORIES} selected`)).toBeTruthy()

    // Select it back
    await fireEvent.press(getByText('Food'))
    expect(getByText(`2 of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })

  it('allows deselecting a category', async () => {
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={['Food']}
      />
    )

    await fireEvent.press(getByText('Food'))
    expect(getByText(`0 of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })

  it('prevents selecting more than MAX_CATEGORIES', async () => {
    const currentCategories = ['Food', 'Transportation', 'Groceries', 'Utilities']
    const { getByText, getByPlaceholderText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={currentCategories}
      />
    )

    // All 4 are already selected
    expect(getByText(`4 of ${MAX_CATEGORIES} selected`)).toBeTruthy()

    // Try to add a custom category - it should be added but NOT auto-selected
    const input = getByPlaceholderText('Add custom category')
    await act(() => {
      await fireEvent.changeText(input, 'Entertainment')
    })
    await fireEvent(input, 'submitEditing')

    // Should still be 4 selected (new category added but not selected)
    expect(getByText('Entertainment')).toBeTruthy()
    expect(getByText(`4 of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })

  it('calls onSave with selected categories when Save is pressed', async () => {
    const currentCategories = ['Food', 'Transportation', 'Groceries', 'Utilities']
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={currentCategories}
      />
    )

    await fireEvent.press(getByText('Save'))
    expect(mockOnSave).toHaveBeenCalledWith(currentCategories)
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('does not call onSave when less than MAX_CATEGORIES selected', async () => {
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={['Food']}
      />
    )

    await fireEvent.press(getByText('Save'))
    expect(mockOnSave).not.toHaveBeenCalled()
  })

  it('calls onClose when Cancel is pressed', async () => {
    const { getByText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={['Food', 'Transportation']}
      />
    )

    await fireEvent.press(getByText('Cancel'))
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('allows adding a custom category', async () => {
    const { getByText, getByPlaceholderText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={[]}
      />
    )

    const input = getByPlaceholderText('Add custom category')
    await act(() => {
      await fireEvent.changeText(input, 'Custom Category')
    })
    await fireEvent(input, 'submitEditing')

    expect(getByText('Custom Category')).toBeTruthy()
    expect(getByText(`1 of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })

  it('does not add duplicate custom category', async () => {
    const { getByText, getByPlaceholderText } = await render(
      <EditQuickCategories
        isVisible={true}
        onClose={mockOnClose}
        onSave={mockOnSave}
        currentCategories={['Food']}
      />
    )

    const input = getByPlaceholderText('Add custom category')
    await act(() => {
      await fireEvent.changeText(input, 'Food')
    })
    await fireEvent(input, 'submitEditing')

    // Should still only have 1 selected
    expect(getByText(`1 of ${MAX_CATEGORIES} selected`)).toBeTruthy()
  })
})
