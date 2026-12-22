import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { CategoriesManageView } from './categories-manage-view'
import * as stories from './categories-manage-view.stories'

const { Playground, Full, End, NoneOfYours, NothingOnStrip, OnlyYours, LongNarrow, Loading, Failed } =
  composeStories(stories)

function rowNames(testID: string) {
  return within(screen.getByTestId(testID))
    .getAllByTestId(/^categories-manage-row-\d+$/)
    .map((row) => row.props.accessibilityLabel.split(', ')[0])
}

describe('CategoriesManageView', () => {
  it('lists the user’s own categories and the built-in ones, Other last, each with its count', async () => {
    await render(<Full />)

    expect(rowNames('categories-manage-yours')).toEqual(['Pets', 'Dairy'])
    expect(rowNames('categories-manage-built-in')).toEqual([
      'Food & dining',
      'Groceries',
      'Transport',
      'Bills',
      'Shopping',
      'Personal care',
      'Other',
    ])
    expect(screen.getByRole('button', { name: 'Pets, 1 expense' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Food & dining, 84 expenses, on the Home strip' })).toBeTruthy()
  })

  it('opens a row, but not Other', async () => {
    const onEdit = jest.fn()
    await render(<Full onEdit={onEdit} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Dairy, 6 expenses' }))
    expect(onEdit).toHaveBeenCalledWith(13)
    expect(screen.queryByRole('button', { name: /^Other/ })).toBeNull()
    expect(screen.getByTestId('categories-manage-row-14').props.accessibilityLabel).toBe('Other, 3 expenses')
  })

  it('links to the Home strip with its four names, and says four sit there', async () => {
    const onHomeStrip = jest.fn()
    await render(<Full onHomeStrip={onHomeStrip} />)

    expect(screen.getByText('Food & dining · Groceries · Transport · Bills')).toBeTruthy()
    expect(
      screen.getByText('Tap one to rename it, or change its icon and colour. Four of them sit on the Home strip.')
    ).toBeTruthy()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Home strip, Food & dining, Groceries, Transport, Bills' })
    )
    expect(onHomeStrip).toHaveBeenCalledTimes(1)
  })

  it('makes a new one from "+ New"', async () => {
    const onNew = jest.fn()
    await render(<Full onNew={onNew} />)

    await fireEvent.press(screen.getByRole('button', { name: 'New category' }))
    expect(onNew).toHaveBeenCalledTimes(1)
  })

  it('goes back', async () => {
    const onBack = jest.fn()
    await render(<Full onBack={onBack} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('says when the user has none of their own', async () => {
    await render(<NoneOfYours />)

    expect(screen.getByText('None yet. Tap New to make one, with its own icon and colour.')).toBeTruthy()
    expect(screen.queryByTestId('categories-manage-yours')).toBeNull()
  })

  it('says when nothing is on the Home strip', async () => {
    await render(<NothingOnStrip />)

    expect(screen.getByText('None yet · choose four for Home')).toBeTruthy()
    expect(screen.getByText('Tap one to rename it, or change its icon and colour.')).toBeTruthy()
  })

  it('lists Other alone under Built in when there is no built-in category', async () => {
    await render(<OnlyYours />)

    expect(rowNames('categories-manage-built-in')).toEqual(['Other'])
  })

  it('keeps long names and large counts, at 360 dp', async () => {
    await render(<LongNarrow />)

    expect(
      screen.getByRole('button', { name: 'Weekend trips with fa, 1,23,456 expenses, on the Home strip' })
    ).toBeTruthy()
    expect(
      screen.getByText('Weekend trips with fa · Mmmmmmmmmmmmmmmmmmmm · Food & dining · Personal care')
    ).toBeTruthy()
  })

  it('shows nothing and no "+ New" while loading', async () => {
    await render(<Loading />)

    expect(screen.queryByTestId('categories-manage-list')).toBeNull()
    expect(screen.queryByRole('button', { name: 'New category' })).toBeNull()
  })

  it('offers Try again when the categories cannot be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    expect(screen.getByText('Something went wrong')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders the playground and the end of the list', async () => {
    await render(<Playground />)
    expect(screen.getByText('Yours')).toBeTruthy()

    await render(<End />)
    expect(screen.getByText('Other')).toBeTruthy()
  })

  it('counts any number on the strip', async () => {
    await render(
      <CategoriesManageView
        categories={[
          {
            id: 1,
            name: 'Gym',
            look: { kind: 'letter', letter: 'G', slot: 0 },
            kind: 'yours',
            count: 0,
            onStrip: true,
          },
        ]}
        onBack={jest.fn()}
        onNew={jest.fn()}
        onHomeStrip={jest.fn()}
        onEdit={jest.fn()}
        onRetry={jest.fn()}
      />
    )

    expect(
      screen.getByText('Tap one to rename it, or change its icon and colour. One of them sits on the Home strip.')
    ).toBeTruthy()
  })
})
