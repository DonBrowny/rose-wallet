import { IMPORTS, ODD_IMPORTS } from '@/gallery/sample-imports'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { undoImportMessage } from './past-imports-view'
import * as stories from './past-imports-view.stories'

const { Playground, Imports, UndoDialog, UndoNothingAdded, Undoing, Empty, Narrow, Loading, Failed } =
  composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('PastImportsView', () => {
  it('shows a card for each import: template, account, file, period and counts', async () => {
    await render(<Imports />)

    expect(screen.getByRole('header', { name: 'Past imports' })).toBeTruthy()
    expect(
      screen.getByText('Each statement you imported. Undo removes only the transactions that import added.')
    ).toBeTruthy()
    const card = within(screen.getByTestId('imports-card-3'))
    expect(card.getByText('HDFC savings account mine')).toBeTruthy()
    expect(card.getByLabelText('account ending 4321')).toBeTruthy()
    expect(card.getByText('HDFC-savings-Dec-2026.xlsx')).toBeTruthy()
    expect(card.getByText('1 – 14 Dec 2026')).toBeTruthy()
    expect(card.getByText('30 added, 11 already in Rose · imported 17 Dec 2026')).toBeTruthy()
    expect(screen.getAllByText('Undo import')).toHaveLength(3)
  })

  it('leaves out the account and the period when the import has none', async () => {
    await render(<Narrow />)

    expect(within(screen.getByTestId('imports-card-5')).queryByText(/••••/)).toBeNull()
    const noDates = within(screen.getByTestId('imports-card-4'))
    expect(noDates.getByText('0 added, 9 already in Rose · imported 18 Dec 2026')).toBeTruthy()
    expect(noDates.queryByText(/ – |^-$/)).toBeNull()
  })

  it('calls back with the import for Undo import', async () => {
    const onUndo = jest.fn()
    await render(<Imports onUndo={onUndo} />)

    await press('Undo import of Union-Bank-May-2026.xlsx')

    expect(onUndo).toHaveBeenCalledWith(IMPORTS[1])
  })

  it('asks before undoing, and Cancel closes the dialog without undoing', async () => {
    await render(<Playground />)

    await press('Undo import of coop-statement.csv')
    expect(screen.getByTestId('imports-undo-dialog')).toBeTruthy()
    await press('Cancel')

    expect(screen.queryByTestId('imports-undo-dialog')).toBeNull()
    expect(screen.getByTestId('imports-card-1')).toBeTruthy()
  })

  it('says how many transactions undoing removes (53)', async () => {
    const onConfirmUndo = jest.fn()
    await render(<UndoDialog onConfirmUndo={onConfirmUndo} />)

    expect(
      screen.getByText(
        'This removes the 30 transactions it added. Transactions Rose already had stay. You can import the file again later.'
      )
    ).toBeTruthy()
    await fireEvent.press(
      within(screen.getByTestId('imports-undo-dialog')).getByRole('button', { name: 'Undo import' })
    )
    expect(onConfirmUndo).toHaveBeenCalledTimes(1)
  })

  it('words the dialog for an import that added one transaction, or none', async () => {
    expect(undoImportMessage(ODD_IMPORTS[1])).toBe(
      'This removes the 1 transaction it added. Transactions Rose already had stay. You can import the file again later.'
    )
    expect(undoImportMessage(ODD_IMPORTS[1], 2)).toMatch(
      / later\. The 2 receipts kept with that transaction are deleted too\.$/
    )
    await render(<UndoNothingAdded />)
    expect(
      screen.getByText(
        'It added no transactions, so only the record of the import goes. You can import the file again later.'
      )
    ).toBeTruthy()
  })

  it('holds the button of the import being undone', async () => {
    await render(<Undoing />)

    expect(screen.getByRole('button', { name: 'Undo import of HDFC-savings-Dec-2026.xlsx' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Undo import of coop-statement.csv' })).toBeEnabled()
  })

  it('shows No imports yet without imports, whose button opens the import flow (54)', async () => {
    const onImport = jest.fn()
    await render(<Empty onImport={onImport} />)

    expect(screen.getByRole('header', { name: 'No imports yet' })).toBeTruthy()
    await press('Import a statement')
    expect(onImport).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('imports-list')).toBeNull()
  })

  it('shows a skeleton while loading, and Try again when loading failed', async () => {
    const onRetry = jest.fn()
    await render(<Loading />)
    expect(screen.getByLabelText('Loading your past imports')).toBeTruthy()
    expect(screen.queryByTestId('imports-empty')).toBeNull()

    await render(<Failed onRetry={onRetry} />)
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
