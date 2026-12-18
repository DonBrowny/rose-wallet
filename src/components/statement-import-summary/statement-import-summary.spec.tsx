import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementImportSummary } from './statement-import-summary'

async function renderSummary(overrides: Partial<React.ComponentProps<typeof StatementImportSummary>> = {}) {
  const props = {
    fileName: 'statement.xls',
    templateName: 'Example Savings',
    bank: 'Example Bank',
    account: '4321',
    periodStart: new Date(2026, 2, 2),
    periodEnd: new Date(2026, 2, 31),
    counts: { new: 12, alreadyInRose: 30, toReview: 2 },
    onContinue: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  }
  return { ...(await render(<StatementImportSummary {...props} />)), props }
}

describe('StatementImportSummary', () => {
  it('shows the template, masked account, period and counts', async () => {
    const { getByText, getByTestId } = await renderSummary()

    expect(getByText('Example Savings (Example Bank)')).toBeTruthy()
    expect(getByText('•••• 4321')).toBeTruthy()
    expect(getByText('2 Mar – 31 Mar 2026')).toBeTruthy()
    expect(getByTestId('count-new')).toHaveTextContent('12')
    expect(getByTestId('count-existing')).toHaveTextContent('30')
    expect(getByTestId('count-review')).toHaveTextContent('2')
  })

  it('goes to review when there are possible duplicates, and imports otherwise', async () => {
    const review = await renderSummary()
    await fireEvent.press(review.getByText('Review'))
    expect(review.props.onContinue).toHaveBeenCalled()

    const plain = await renderSummary({ counts: { new: 3, alreadyInRose: 0, toReview: 0 } })
    expect(plain.getByText('Import')).toBeTruthy()
  })

  it('says when there is nothing new, and when the numbers changed', async () => {
    const { getByText } = await renderSummary({ counts: { new: 0, alreadyInRose: 42, toReview: 0 }, changed: true })

    expect(getByText('Nothing new: every row of this statement is already in Rose.')).toBeTruthy()
    expect(getByText(/Transactions changed while importing/)).toBeTruthy()
  })

  it('says when the statement has no account', async () => {
    const { getByText, props } = await renderSummary({ account: null, bank: null })

    expect(getByText('Not on the statement')).toBeTruthy()
    expect(getByText('Example Savings')).toBeTruthy()
    await fireEvent.press(getByText('Cancel'))
    expect(props.onCancel).toHaveBeenCalled()
  })
})
