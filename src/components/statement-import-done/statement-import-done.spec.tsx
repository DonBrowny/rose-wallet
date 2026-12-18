import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementImportDone } from './statement-import-done'

describe('StatementImportDone', () => {
  it('shows the counts and opens the imported month', async () => {
    const onOpenMonth = jest.fn()
    const { getByText, getByTestId } = await render(
      <StatementImportDone
        added={12}
        alreadyInRose={30}
        separated={1}
        monthLabel='March 2026'
        onOpenMonth={onOpenMonth}
        onClose={jest.fn()}
      />
    )

    expect(getByText('Statement imported')).toBeTruthy()
    expect(getByTestId('done-added')).toHaveTextContent('12')
    expect(getByTestId('done-existing')).toHaveTextContent('30')
    expect(getByText('1 you marked as different was added as new.')).toBeTruthy()
    await fireEvent.press(getByText('See March 2026'))
    expect(onOpenMonth).toHaveBeenCalled()
  })

  it('says when nothing was new', async () => {
    const onClose = jest.fn()
    const { getByText, queryByText } = await render(
      <StatementImportDone
        added={0}
        alreadyInRose={42}
        separated={0}
        monthLabel={null}
        onOpenMonth={jest.fn()}
        onClose={onClose}
      />
    )

    expect(getByText('Nothing new')).toBeTruthy()
    expect(queryByText(/See /)).toBeNull()
    await fireEvent.press(getByText('Done'))
    expect(onClose).toHaveBeenCalled()
  })
})
