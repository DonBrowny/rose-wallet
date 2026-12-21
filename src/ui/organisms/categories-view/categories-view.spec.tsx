import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './categories-view.stories'

const { Playground, Month, OwnAndNeutral, OneCategory, Many, LargeNarrow, Empty, Loading, Failed } =
  composeStories(stories)

const hidden = { includeHiddenElements: true }

describe('CategoriesView', () => {
  it("shows the month's total and how many categories it is across", async () => {
    await render(<Month />)

    expect(screen.getByRole('header', { name: 'Categories' })).toBeTruthy()
    expect(screen.getByText('₹38,420')).toBeTruthy()
    expect(screen.getByText('across 8 categories')).toBeTruthy()
    expect(screen.getByLabelText('₹38,420 across 8 categories').props.accessible).toBe(true)
  })

  it('has a row for each category with its amount, share and count, the largest first', async () => {
    await render(<Month />)

    const rows = screen.getAllByTestId(/^categories-row-\d+$/).map((row) => row.props.accessibilityLabel)
    expect(rows).toEqual([
      'Rent & home, ₹9,000, 23% of this month, 1 expense',
      'Groceries, ₹6,340, 17% of this month, 6 expenses',
      'Bills, ₹5,499, 14% of this month, 4 expenses',
      'Transport, ₹5,165, 13% of this month, 6 expenses',
      'Food & dining, ₹4,400, 11% of this month, 8 expenses',
      'Shopping, ₹3,840, 10% of this month, 4 expenses',
      'Health, ₹3,199, 8% of this month, 3 expenses',
      'Entertainment, ₹977, 3% of this month, 2 expenses',
    ])
  })

  it('measures each bar against the largest category', async () => {
    await render(<Month />)

    expect(screen.getByTestId('categories-row-0-bar-fill', hidden)).toHaveStyle({ width: '100%' })
    expect(screen.getByTestId('categories-row-5-bar-fill', hidden)).toHaveStyle({ width: `${(3840 / 9000) * 100}%` })
  })

  it('splits the bar by category, with the neutral colour for Other and Uncategorized', async () => {
    await render(<OwnAndNeutral />)

    const colors = [0, 1, 2, 3].map(
      (index) => screen.getByTestId(`categories-split-part-${index}`, hidden).props.style.backgroundColor
    )
    const neutral = light.categoryNeutral.border
    expect(colors).toEqual([light.categories[7].icon, neutral, neutral, light.categories[8].icon])
    expect(screen.getByLabelText('Food & dining, ₹40, <1% of this month, 1 expense')).toBeTruthy()
  })

  it('shows paise when there are any, so that the rows add up to the total', async () => {
    await render(<LargeNarrow />)

    expect(screen.getByText('₹1,48,46,318.75')).toBeTruthy()
    expect(screen.getByText('₹1,23,45,678.50')).toBeTruthy()
    expect(screen.getByText('₹25,00,000')).toBeTruthy()
    expect(screen.getByText('₹640.25')).toBeTruthy()
  })

  it('says one category', async () => {
    await render(<OneCategory />)

    expect(screen.getByText('across 1 category')).toBeTruthy()
    expect(screen.getByLabelText('Food & dining, ₹480, 100% of this month, 1 expense')).toBeTruthy()
  })

  it('goes back', async () => {
    const onBack = jest.fn()
    await render(<Month onBack={onBack} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('says when nothing is spent yet', async () => {
    await render(<Empty />)

    expect(screen.getByText('No expenses yet in August')).toBeTruthy()
    expect(screen.queryByTestId('categories-list')).toBeNull()
  })

  it('shows nothing while loading, then a skeleton after 300 ms', async () => {
    jest.useFakeTimers()
    try {
      await render(<Loading loadingDelay={undefined} />)
      expect(screen.queryByTestId('categories-loading')).toBeNull()
      expect(screen.queryByTestId('categories-empty')).toBeNull()

      await act(async () => jest.advanceTimersByTime(300))
      expect(screen.getByLabelText('Loading categories')).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })

  it('offers Try again when the categories could not be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Playground', Playground],
    ['Many', Many],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
