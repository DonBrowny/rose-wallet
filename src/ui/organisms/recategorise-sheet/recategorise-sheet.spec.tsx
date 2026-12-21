import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { pastExpensesLine } from './recategorise-sheet'
import * as stories from './recategorise-sheet.stories'

const { Playground, Open, FirstFromMerchant, NoMerchant, ManyCategories, Uncategorized } = composeStories(stories)

async function show(story: React.ReactElement) {
  await render(story, { wrapper: GestureHandlerRootView })
}

function moveButton() {
  return screen.getByTestId('recategorise-move')
}

describe('pastExpensesLine', () => {
  it('counts the past expenses, and speaks of new ones only when there are none', () => {
    expect(pastExpensesLine(6)).toBe('6 past expenses, and new ones as they arrive')
    expect(pastExpensesLine(1)).toBe('1 past expense, and new ones as they arrive')
    expect(pastExpensesLine(0)).toBe('New ones as they arrive')
  })
})

describe('RecategoriseSheet', () => {
  it('shows the merchant, the grid with the current category chosen, and the switch off', async () => {
    await show(<Open />)

    expect(screen.getByText('Recategorise · SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByText('Move to a category')).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(10)
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('switch').props.accessibilityState).toMatchObject({ checked: false })
    expect(screen.getByText('6 past expenses, and new ones as they arrive')).toBeTruthy()
    // Nothing to move yet.
    expect(screen.getByText('Move to Groceries')).toBeTruthy()
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('names the chosen category on the button', async () => {
    await show(<Open />)

    await fireEvent.press(screen.getByRole('radio', { name: 'Transport' }))

    expect(screen.getByText('Move to Transport')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: false })
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('moves this expense only with the switch off', async () => {
    const onMove = jest.fn()
    const onClose = jest.fn()
    await show(
      <Open
        onMove={onMove}
        onClose={onClose}
      />
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Health' }))
    await fireEvent.press(moveButton())

    expect(onMove).toHaveBeenCalledWith(6, false)
    expect(onClose).toHaveBeenCalled()
  })

  it('moves the merchant’s expenses too with the switch on, even to the current category', async () => {
    const onMove = jest.fn()
    await show(<Open onMove={onMove} />)

    await fireEvent.press(screen.getByRole('switch'))
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: false })
    await fireEvent.press(moveButton())

    expect(onMove).toHaveBeenCalledWith(2, true)
  })

  it('forgets the choice and the switch on Cancel', async () => {
    await show(<Playground />)
    await fireEvent.press(screen.getByText('Recategorise'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Bills' }))
    await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(screen.getByTestId('recategorise-cancel'))

    await fireEvent.press(screen.getByText('Recategorise'))

    expect(screen.getByText('Move to Groceries')).toBeTruthy()
    expect(screen.getByRole('switch').props.accessibilityState).toMatchObject({ checked: false })
    expect(screen.getByText('Nothing moved yet')).toBeTruthy()
  })

  it('starts from the new category after a move', async () => {
    await show(<Playground />)
    await fireEvent.press(screen.getByText('Recategorise'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Bills' }))
    await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(moveButton())

    expect(screen.getByText('Moved to 4, with the merchant')).toBeTruthy()
    await fireEvent.press(screen.getByText('Recategorise'))
    expect(screen.getByRole('radio', { name: 'Bills' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('shows the switch for a merchant with no other expense', async () => {
    await show(<FirstFromMerchant />)
    expect(screen.getByText('New ones as they arrive')).toBeTruthy()
  })

  it('leaves the switch out for an expense with no merchant', async () => {
    await show(<NoMerchant />)
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('lays every category out in rows of four, Other and the user’s own included', async () => {
    await show(<ManyCategories />)
    expect(screen.getAllByRole('radio')).toHaveLength(13)
    expect(screen.getByRole('radio', { name: 'Other' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByText('Pets')).toBeTruthy()
  })

  it('waits for a choice when the expense has no category', async () => {
    await show(<Uncategorized />)
    expect(screen.getByText('Move')).toBeTruthy()
    expect(moveButton().props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByRole('radio', { name: 'Gifts' }))
    expect(screen.getByText('Move to Gifts')).toBeTruthy()
  })
})
