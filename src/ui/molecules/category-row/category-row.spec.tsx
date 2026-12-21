import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { OTHER_LOOK } from '@/utils/category/category-look'
import * as stories from './category-row.stories'

const { Playground, Looks, LongText } = composeStories(stories)

const hidden = { includeHiddenElements: true }

describe('CategoryRow', () => {
  it('shows the name, the amount, the share and the count', async () => {
    await render(<Playground />)

    expect(screen.getByText('Groceries')).toBeTruthy()
    expect(screen.getByText('₹6,340')).toBeTruthy()
    expect(screen.getByText('17% · 6 txns')).toBeTruthy()
  })

  it('counts one expense', async () => {
    await render(<Playground count={1} />)

    expect(screen.getByText('17% · 1 txn')).toBeTruthy()
    expect(screen.getByLabelText('Groceries, ₹6,340, 17% of this month, 1 expense')).toBeTruthy()
  })

  it('is one item for TalkBack, and not a button', async () => {
    await render(<Playground />)

    expect(screen.getByLabelText('Groceries, ₹6,340, 17% of this month, 6 expenses').props.accessible).toBe(true)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it("draws the bar in the category's colour, and in the neutral one for Other", async () => {
    await render(<Playground testID='row' />)
    expect(screen.getByTestId('row-bar-fill', hidden)).toHaveStyle({
      width: '70%',
      backgroundColor: light.categories[1].icon,
    })

    await render(
      <Playground
        testID='row'
        look={OTHER_LOOK}
      />
    )
    expect(screen.getByTestId('row-bar-fill', hidden)).toHaveStyle({ backgroundColor: light.categoryNeutral.border })
  })

  it('cuts a long name, not the amount', async () => {
    await render(<LongText />)

    expect(screen.getByText(/^Weekend trips/).props.numberOfLines).toBe(1)
    expect(screen.getByText('₹1,23,45,678.50').props.numberOfLines).toBeUndefined()
  })

  it.each([
    ['Playground', Playground],
    ['Looks', Looks],
    ['LongText', LongText],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
