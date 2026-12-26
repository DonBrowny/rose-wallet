import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './merchants-view.stories'

const { Full, Found, NoMatch, Combine, Empty, Loading, Failed } = composeStories(stories)

const labels = () => screen.getAllByTestId(/^merchants-row-/).map((row) => row.props.accessibilityLabel)

describe('MerchantsView', () => {
  it('lists the merchants in the order given, and opens one', async () => {
    const onOpen = jest.fn()
    await render(<Full onOpen={onOpen} />)

    expect(labels().slice(0, 3)).toEqual([
      'Swiggy, Food & dining, 84 expenses',
      'Paytm, Always ask, 37 expenses',
      'Uber, Transport, 31 expenses',
    ])
    await fireEvent.press(screen.getByTestId('merchants-row-3'))
    expect(onOpen).toHaveBeenCalledWith(3)
  })

  it('narrows the list while typing, and Clear brings it back', async () => {
    await render(<Full />)
    const all = labels().length

    await fireEvent.changeText(screen.getByLabelText('Search merchants'), 'swiggy')
    expect(labels()).toEqual(['Swiggy, Food & dining, 84 expenses', 'SWIGGY INSTAMART, Groceries, 12 expenses'])

    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }))
    expect(labels()).toHaveLength(all)
  })

  it('says by which other name it found a merchant', async () => {
    await render(<Found />)
    expect(labels()).toContain('Uber, Also Uber India, 31 expenses')
  })

  it('says when no name has what was typed', async () => {
    await render(<NoMatch />)
    expect(screen.getByText('No merchant matches “Zepto”.')).toBeTruthy()
  })

  it('has the similar names first when it picks one to combine, each once', async () => {
    await render(<Combine />)

    for (const name of ['Combine Swiggy with', 'Similar names', 'Other merchants']) {
      expect(screen.getByRole('header', { name })).toBeTruthy()
    }
    expect(labels()[0]).toBe('SWIGGY INSTAMART, Groceries, 12 expenses')
    expect(screen.getAllByTestId('merchants-row-6')).toHaveLength(1)

    await fireEvent.changeText(screen.getByLabelText('Search merchants'), 'uber')
    expect(screen.queryByText('Similar names')).toBeNull()
    expect(labels()).toEqual(['Uber, Transport, 31 expenses'])
  })

  it('has a state for no merchants, loading, and a failed load with Try again', async () => {
    const onRetry = jest.fn()
    const { rerender } = await render(<Empty />)
    expect(screen.getByText('No merchants yet')).toBeTruthy()
    expect(screen.queryByLabelText('Search merchants')).toBeNull()

    await rerender(<Loading />)
    expect(screen.queryByText('No merchants yet')).toBeNull()

    await rerender(<Failed onRetry={onRetry} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
