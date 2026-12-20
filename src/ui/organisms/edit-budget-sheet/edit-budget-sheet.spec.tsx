import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './edit-budget-sheet.stories'

const { Playground, Open, LastDay, NoBudget, OverBudget } = composeStories(stories)

async function open() {
  await render(<Playground />, { wrapper: GestureHandlerRootView })
  await fireEvent.press(screen.getByText('Edit 60000'))
}

// One step of the slider: ₹2,500.
async function raiseBudget() {
  await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
}

describe('EditBudgetSheet', () => {
  it('shows the month, the budget and what it leaves per day', async () => {
    await open()
    expect(screen.getByText('August budget')).toBeTruthy()
    expect(screen.getByTestId('budget-input-amount')).toHaveTextContent('60,000')
    expect(screen.getByText('₹1,541 a day for the next 14 days')).toBeTruthy()
  })

  it('updates the daily line while editing and saves the new budget', async () => {
    await open()
    await raiseBudget()
    expect(screen.getByText('₹1,720 a day for the next 14 days')).toBeTruthy()

    await fireEvent.press(screen.getByText('Save budget'))

    expect(screen.queryByText('August budget')).toBeNull()
    expect(screen.getByText('Edit 62500')).toBeTruthy()
  })

  it('forgets the change on Cancel', async () => {
    await open()
    await raiseBudget()
    await fireEvent.press(screen.getByText('Cancel'))

    await fireEvent.press(screen.getByText('Edit 60000'))
    expect(screen.getByTestId('budget-input-amount')).toHaveTextContent('60,000')
  })

  it('speaks of today on the last day', async () => {
    await render(<LastDay />, { wrapper: GestureHandlerRootView })
    expect(screen.getByText('₹21,580 for today')).toBeTruthy()
  })

  it('leaves nothing per day over budget', async () => {
    await render(<OverBudget />, { wrapper: GestureHandlerRootView })
    expect(screen.getByText('₹0 a day for the next 14 days')).toBeTruthy()
  })

  it('starts at ₹60,000 with no budget, and saves it unchanged', async () => {
    await render(<NoBudget />, { wrapper: GestureHandlerRootView })
    expect(screen.getByTestId('budget-input-amount')).toHaveTextContent('60,000')
    await fireEvent.press(screen.getByText('Save budget'))
    expect(screen.getByText('Edit 60000')).toBeTruthy()
  })

  it('starts open in the Open story', async () => {
    await render(<Open />, { wrapper: GestureHandlerRootView })
    expect(screen.getByText('August budget')).toBeTruthy()
  })
})
