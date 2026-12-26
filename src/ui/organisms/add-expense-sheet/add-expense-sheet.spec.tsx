import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AddExpenseSheet } from './add-expense-sheet'
import * as stories from './add-expense-sheet.stories'

const { Playground, Open, Waiting } = composeStories(stories)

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

    await fireEvent.press(screen.getByRole('button', { name: /^Scan messages/ }))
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
    expect(screen.getByRole('button', { name: 'Scan messages, Bank alerts, read on this phone' })).toBeTruthy()

    await screen.rerender(<Waiting />)
    expect(screen.getByRole('button', { name: 'Scan messages, 3 waiting for review' })).toBeTruthy()
  })

  it('opens and closes in the story', async () => {
    await render(<Playground />)
    expect(screen.queryByText('Scan messages')).toBeNull()
    await fireEvent.press(screen.getByText('Open the sheet'))
    await fireEvent.press(screen.getByText('Scan messages'))
    expect(screen.queryByText('Scan messages')).toBeNull()
  })
})
