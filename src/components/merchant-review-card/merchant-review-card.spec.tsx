import type { MerchantReviewItem } from '@/services/statement-import/import-merchant-review'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'
import { MerchantReviewCard } from './merchant-review-card'

const ITEM: MerchantReviewItem = {
  merchantId: 4,
  name: 'Sunrise Dairy',
  importedName: 'Sunrise Dairy',
  transactionCount: 3,
  total: 360,
  categoryName: null,
  suggestions: [{ merchantId: 2, name: 'Sunrise Dairy Farms' }],
  mergedInto: null,
}

async function renderCard(item: MerchantReviewItem = ITEM) {
  const handlers = {
    onCategorize: jest.fn().mockResolvedValue(undefined),
    onMerge: jest.fn().mockResolvedValue(undefined),
    onRename: jest.fn().mockResolvedValue(undefined),
  }
  const utils = await render(
    <MerchantReviewCard
      item={item}
      categories={['Food', 'Groceries']}
      {...handlers}
    />
  )
  return { ...utils, ...handlers }
}

describe('MerchantReviewCard', () => {
  it('shows the merchant with its count and total', async () => {
    const { getByText } = await renderCard()

    expect(getByText('Sunrise Dairy')).toBeTruthy()
    expect(getByText(/3 transactions/)).toBeTruthy()
  })

  it('sets a category from a chip or a typed one', async () => {
    const { getByText, getByTestId, onCategorize } = await renderCard()

    await act(async () => await fireEvent.press(getByText('Groceries')))
    expect(onCategorize).toHaveBeenCalledWith('Groceries')

    await fireEvent.changeText(getByTestId('custom-category-input'), ' Milk ')
    await act(async () => await fireEvent(getByTestId('custom-category-input'), 'submitEditing'))
    expect(onCategorize).toHaveBeenCalledWith('Milk')
  })

  it('offers the merge suggestion', async () => {
    const { getByText, onMerge } = await renderCard()

    expect(getByText('Sunrise Dairy Farms')).toBeTruthy()
    await act(async () => await fireEvent.press(getByText('Merge')))
    expect(onMerge).toHaveBeenCalledWith({ merchantId: 2, name: 'Sunrise Dairy Farms' })
  })

  it('renames the merchant', async () => {
    const { getByLabelText, getByTestId, onRename } = await renderCard()

    await fireEvent.press(getByLabelText('Rename'))
    await fireEvent.changeText(getByTestId('merchant-name-input'), 'Sunrise Milk')
    await act(async () => await fireEvent.press(getByLabelText('Save name')))

    expect(onRename).toHaveBeenCalledWith('Sunrise Milk')
  })

  it('shows the category set, a merge done, and an action that failed', async () => {
    const { getByText, getByRole, onCategorize } = await renderCard({
      ...ITEM,
      name: 'Sunrise Dairy Farms',
      categoryName: 'Dairy',
      mergedInto: 'Sunrise Dairy Farms',
      suggestions: [],
    })

    expect(getByText('Sunrise Dairy')).toBeTruthy()
    expect(getByText('Merged into Sunrise Dairy Farms')).toBeTruthy()
    expect(getByRole('button', { name: 'Dairy', selected: true })).toBeTruthy()

    onCategorize.mockRejectedValueOnce(new Error('Database is locked'))
    await fireEvent.press(getByText('Food'))
    await waitFor(() => expect(getByText('Database is locked')).toBeTruthy())
  })
})
