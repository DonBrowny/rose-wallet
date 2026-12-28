import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AddExpenseSheet } from './add-expense-sheet'
import * as stories from './add-expense-sheet.stories'

const { Playground, Open, Waiting, ShareTip } = composeStories(stories)

describe('AddExpenseSheet', () => {
  it('calls the handler of the option pressed', async () => {
    const onTypeExpense = jest.fn()
    const onScanMessages = jest.fn()
    const onImportStatement = jest.fn()
    await render(
      <AddExpenseSheet
        visible
        onClose={jest.fn()}
        onTypeExpense={onTypeExpense}
        onScanMessages={onScanMessages}
        onImportStatement={onImportStatement}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: /^Type it in/ }))
    expect(onTypeExpense).toHaveBeenCalledTimes(1)
    expect(onScanMessages).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: /^Scan SMS/ }))
    expect(onScanMessages).toHaveBeenCalledTimes(1)
    expect(onImportStatement).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: /^Import a statement/ }))
    expect(onImportStatement).toHaveBeenCalledTimes(1)
  })

  it('starts open in the Open story', async () => {
    await render(<Open />)
    expect(screen.getByText('Add an expense')).toBeTruthy()
  })

  it('says how many spends wait for review, once some do', async () => {
    await render(<Open />)
    expect(screen.getByRole('button', { name: 'Scan SMS, Bank alerts, read on this phone' })).toBeTruthy()

    await screen.rerender(<Waiting />)
    expect(screen.getByRole('button', { name: 'Scan SMS, 3 waiting for review' })).toBeTruthy()
  })

  it('tells of sharing a payment screenshot only when it is asked to, and not as a button', async () => {
    await render(<Open />)
    expect(screen.queryByTestId('add-expense-share-tip')).toBeNull()

    await screen.rerender(<ShareTip />)
    const tip = 'Paid by UPI? Tap Share on the payment in your UPI app, then pick Rose Wallet.'
    expect(talkBackStops(screen.container).at(-1)).toMatchObject({ name: tip, role: undefined, isPressable: false })
    expect(screen.getAllByRole('button').filter(({ props }) => /UPI/.test(props.accessibilityLabel))).toEqual([])
  })

  it('opens and closes in the story', async () => {
    await render(<Playground />)
    expect(screen.queryByText('Scan SMS')).toBeNull()
    await fireEvent.press(screen.getByText('Open the sheet'))
    await fireEvent.press(screen.getByText('Scan SMS'))
    expect(screen.queryByText('Scan SMS')).toBeNull()
  })
})
