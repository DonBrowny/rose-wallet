import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { MerchantCard, type MerchantCardProps } from './merchant-card'
import * as stories from './merchant-card.stories'
import { QUICK_CATEGORIES } from './merchant-card.stories'

const { Failing, Playground, States } = composeStories(stories)

function props(overrides: Partial<MerchantCardProps> = {}): MerchantCardProps {
  return {
    name: 'SUNRISE DAIRY PVT',
    transactionCount: 2,
    total: 1120,
    categoryName: null,
    categories: QUICK_CATEGORIES,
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

  it('files it under another category typed by name, and shows a chip for it', async () => {
    const p = props()
    const { rerender } = await render(<MerchantCard {...p} />)

    await fireEvent.changeText(screen.getByTestId('merchant-other'), ' Stationery ')
    expect(screen.getByText('Press done to file it under “Stationery”.')).toBeTruthy()
    await fireEvent(screen.getByTestId('merchant-other'), 'submitEditing')
    expect(p.onCategorize).toHaveBeenCalledWith('Stationery')

    await rerender(<MerchantCard {...props({ categoryName: 'Stationery' })} />)
    expect(screen.getByTestId('merchant-category-Stationery')).toBeTruthy()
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
