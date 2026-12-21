import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './month-row.stories'

const { Playground, States, LongText } = composeStories(stories)

describe('MonthRow', () => {
  it('shows the month, the change, the detail and the total of the budget', async () => {
    await render(<Playground />)

    expect(screen.getByText('April 2026')).toBeTruthy()
    expect(screen.getByText('+₹7,640')).toBeTruthy()
    expect(screen.getByText('104 expenses · over by ₹1,840')).toBeTruthy()
    expect(screen.getByText('₹61,840')).toBeTruthy()
    expect(screen.getByText('of ₹60,000')).toBeTruthy()
  })

  it('draws an increase in the brand colour, and anything else in textSubtle', async () => {
    await render(<Playground />)
    expect(screen.getByText('+₹7,640')).toHaveStyle({ color: light.colors.brandLink })

    await render(<Playground increased={false} />)
    expect(screen.getByText('+₹7,640')).toHaveStyle({ color: light.colors.textSubtle })
  })

  it('is one button for TalkBack, with the change in words', async () => {
    const onPress = jest.fn()
    await render(<Playground onPress={onPress} />)

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'April 2026, ₹61,840 of ₹60,000, 104 expenses · over by ₹1,840, ₹7,640 more than the month before',
      })
    )

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('leaves out the budget and the change when there are none', async () => {
    await render(
      <Playground
        budget={undefined}
        change={undefined}
        changeLabel={undefined}
        detail='104 expenses'
      />
    )

    expect(screen.getByRole('button', { name: 'April 2026, ₹61,840, 104 expenses' })).toBeTruthy()
    expect(screen.queryByText(/^of /)).toBeNull()
  })

  it('draws the pressed state for the gallery', async () => {
    await render(
      <Playground
        testID='row'
        showPressed
      />
    )

    expect(screen.getByTestId('row')).toHaveStyle({ backgroundColor: light.colors.statePressedBg })
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['LongText', LongText],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
