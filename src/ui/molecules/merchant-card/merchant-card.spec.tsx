import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { MerchantCard, type MerchantCardProps } from './merchant-card'
import * as stories from './merchant-card.stories'
import { ALL_CATEGORIES, QUICK_CATEGORIES } from './merchant-card.stories'

const { Failing, Playground, States, AnotherCategory } = composeStories(stories)

function props(overrides: Partial<MerchantCardProps> = {}): MerchantCardProps {
  return {
    name: 'SUNRISE DAIRY PVT',
    transactionCount: 2,
    total: 1120,
    categoryName: null,
    categories: QUICK_CATEGORIES,
    allCategories: QUICK_CATEGORIES,
    suggestion: 'Sunrise Dairy',
    mergedInto: null,
    onRename: jest.fn().mockResolvedValue(undefined),
    onCategorize: jest.fn().mockResolvedValue(undefined),
    onMerge: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('MerchantCard', () => {
  it('says so when a change fails, in the Failing story', async () => {
    await render(<Failing />)

    await fireEvent.press(screen.getByTestId('merchant-category-Groceries'))

    expect(await screen.findByText('That didn’t work. Try again.')).toBeTruthy()
  })

  it('shows the name, the count and total, and the four quick categories', async () => {
    await render(<MerchantCard {...props()} />)

    expect(screen.getByText('SUNRISE DAIRY PVT')).toBeTruthy()
    expect(screen.getByText('2 transactions · ₹1,120.00')).toBeTruthy()
    for (const { name } of QUICK_CATEGORIES) expect(screen.getByTestId(`merchant-category-${name}`)).toBeTruthy()
  })

  it('files the merchant under a quick category', async () => {
    const p = props()
    await render(<MerchantCard {...p} />)

    await fireEvent.press(screen.getByTestId('merchant-category-Groceries'))
    expect(p.onCategorize).toHaveBeenCalledWith('Groceries')
  })

  it('makes a new category from "Another category" with +, and shows a chip and a line for it', async () => {
    const p = props()
    const { rerender } = await render(<MerchantCard {...p} />)

    await fireEvent.changeText(screen.getByTestId('merchant-other-input'), ' Stationery ')
    expect(
      screen.getByText('Tap + to add “Stationery” as a new category and use it here. A close match shows as you type.')
    ).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))
    expect(p.onCategorize).toHaveBeenCalledWith('Stationery')
    expect(screen.getByTestId('merchant-other-input').props.value).toBe('')

    await rerender(<MerchantCard {...props({ ...p, categoryName: 'Stationery' })} />)
    expect(screen.getByTestId('merchant-category-Stationery')).toBeTruthy()
    expect(
      screen.getByText('Stationery added. Change its icon or colour any time in Settings › Categories.')
    ).toBeTruthy()
  })

  it('offers a close match as a name is typed, and "Use" files it there', async () => {
    const p = props({ allCategories: ALL_CATEGORIES })
    await render(<MerchantCard {...p} />)

    await fireEvent.changeText(screen.getByTestId('merchant-other-input'), 'Helth')
    await fireEvent.press(screen.getByRole('button', { name: 'Use Health' }))

    expect(p.onCategorize).toHaveBeenCalledWith('Health')
    expect(screen.queryByText(/added\. Change its icon/)).toBeNull()
  })

  it('files a name typed in other capitals under the existing category, by its own name', async () => {
    const p = props({ allCategories: ALL_CATEGORIES })
    await render(<MerchantCard {...p} />)

    await fireEvent.changeText(screen.getByTestId('merchant-other-input'), 'SHOPPING')
    await fireEvent(screen.getByTestId('merchant-other-input'), 'submitEditing')

    expect(p.onCategorize).toHaveBeenCalledWith('Shopping')
  })

  it('cannot file under an empty name, and stops at 20 characters', async () => {
    const p = props()
    await render(<MerchantCard {...p} />)

    await fireEvent.changeText(screen.getByTestId('merchant-other-input'), '   ')
    expect(screen.getByRole('button', { name: 'Add category' })).toBeDisabled()
    expect(screen.getByTestId('merchant-other-input').props.maxLength).toBe(20)
  })

  it('draws a category off the quick list with its own look', async () => {
    await render(<MerchantCard {...props({ allCategories: ALL_CATEGORIES, categoryName: 'Stationery' })} />)

    expect(screen.getByText('S', { includeHiddenElements: true })).toBeTruthy()
  })

  it('renders the AnotherCategory story', async () => {
    await render(<AnotherCategory />)

    expect(screen.getByText('Stationery already exists.')).toBeTruthy()
    expect(screen.getByTestId('merchant-added')).toBeTruthy()
  })

  it('renames it, and leaves the name alone when nothing changed', async () => {
    const p = props()
    await render(<MerchantCard {...p} />)

    await fireEvent.press(screen.getByLabelText('Rename SUNRISE DAIRY PVT'))
    await fireEvent.press(screen.getByLabelText('Save name'))
    expect(p.onRename).not.toHaveBeenCalled()
    expect(screen.getByText('SUNRISE DAIRY PVT')).toBeTruthy()

    await fireEvent.press(screen.getByLabelText('Rename SUNRISE DAIRY PVT'))
    await fireEvent.changeText(screen.getByTestId('merchant-name-input'), 'Sunrise Dairy Pvt')
    await fireEvent.press(screen.getByLabelText('Save name'))
    expect(p.onRename).toHaveBeenCalledWith('Sunrise Dairy Pvt')
  })

  it('merges it into the suggested merchant, then says so and hides the suggestion', async () => {
    const p = props()
    const { rerender } = await render(<MerchantCard {...p} />)

    expect(screen.getByText(/Same as/)).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Merge into Sunrise Dairy'))
    expect(p.onMerge).toHaveBeenCalled()

    await rerender(<MerchantCard {...props({ mergedInto: 'Sunrise Dairy' })} />)
    expect(screen.queryByText(/Same as/)).toBeNull()
    expect(screen.getByText('Merged into Sunrise Dairy · 2 transactions · ₹1,120.00')).toBeTruthy()
  })

  it('says when a change failed', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const p = props({ onCategorize: jest.fn().mockRejectedValue(new Error('db')) })
    await render(<MerchantCard {...p} />)

    await fireEvent.press(screen.getByTestId('merchant-category-Bills'))
    expect(await screen.findByText('That didn’t work. Try again.')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)
    expect(screen.toJSON()).toBeTruthy()
  })
})
