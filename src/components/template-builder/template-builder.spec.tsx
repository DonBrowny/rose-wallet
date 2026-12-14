import { defaultTemplates } from '@/utils/statement/default-templates'
import { hdfcSavingsRows, iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { TemplateBuilder } from './template-builder'

// Synthetic statements only (see statement-fixtures.ts).

function renderBuilder(rows: StatementCell[][], base: StatementTemplate | null = null) {
  const onSave = jest.fn().mockResolvedValue(undefined)
  const onCancel = jest.fn()
  const utils = render(
    <TemplateBuilder
      rows={rows}
      base={base}
      intro='Intro text'
      saveLabel='Save it'
      cancelLabel='Cancel'
      onSave={onSave}
      onCancel={onCancel}
    />
  )
  return { ...utils, onSave, onCancel }
}

function isDisabled(element: { props: { accessibilityState?: { disabled?: boolean } } }) {
  return element.props.accessibilityState?.disabled === true
}

describe('TemplateBuilder', () => {
  it('highlights header-like rows and waits for one to be tapped', () => {
    const { getByTestId, getByText, getByRole, onCancel } = renderBuilder(hdfcSavingsRows)

    expect(getByText('Intro text')).toBeTruthy()
    expect(getByTestId('statement-row-6').props.accessibilityHint).toBe('Looks like a header row')
    expect(getByTestId('statement-row-0').props.accessibilityHint).toBeUndefined()
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(true)

    fireEvent.press(getByTestId('statement-row-6'))
    expect(getByTestId('statement-row-6').props.accessibilityState).toEqual({ selected: true })
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(false)

    fireEvent.press(getByText('Cancel'))
    expect(onCancel).toHaveBeenCalled()
  })

  it('asks how ambiguous dates are written before going on', () => {
    const { getByTestId, getByText, getByRole } = renderBuilder(hdfcSavingsRows)
    fireEvent.press(getByTestId('statement-row-6'))
    fireEvent.press(getByText('Next'))

    expect(getByText('Choose how the dates are written.')).toBeTruthy()
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(true)

    fireEvent.press(getByText('Day first: 02/04/24 is 2 Apr 2024'))
    expect(getByText('Month first: 02/04/24 is 4 Feb 2024')).toBeTruthy()
    fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 3 transactions')).toBeTruthy()
  })

  it('lets the user change what a column holds, and lists what is missing', () => {
    const { getByTestId, getByText, getAllByText } = renderBuilder(hdfcSavingsRows)
    fireEvent.press(getByTestId('statement-row-6'))
    fireEvent.press(getByText('Next'))

    // Narration is the second column: its Description chip is selected; tapping it clears it
    fireEvent.press(getAllByText('Description')[1])
    expect(getByText('Mark the description column.')).toBeTruthy()
  })

  it('shows what the template reads, and saves it with the name and bank typed', async () => {
    const { getByTestId, getByText, getByPlaceholderText, getByRole, onSave } = renderBuilder(iciciCreditCardRows)
    fireEvent.press(getByTestId('statement-row-3'))
    fireEvent.press(getByText('Next'))
    expect(getByText('Credits end with')).toBeTruthy()
    fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 4 transactions')).toBeTruthy()
    expect(getByText('SAMPLE ONLINE STORE MUMBAI IN')).toBeTruthy()
    expect(getByText('+₹5,000.00')).toBeTruthy()
    expect(isDisabled(getByRole('button', { name: 'Save it' }))).toBe(true)

    fireEvent.changeText(getByPlaceholderText('e.g. Savings account'), 'Rewards card')
    fireEvent.changeText(getByPlaceholderText('e.g. Example Bank'), 'Example Bank')
    await act(async () => fireEvent.press(getByText('Save it')))

    expect(onSave).toHaveBeenCalledWith({
      id: 'new-template',
      name: 'Rewards card',
      bank: 'Example Bank',
      columns: [
        { role: 'date', header: 'Transaction Date', format: 'dd-MM-yyyy' },
        { role: 'narration', header: 'Details' },
        { role: 'amount', header: 'Amount (INR)', crMarker: 'Cr.', drMarker: 'Dr.' },
      ],
    })
  })

  it('warns about amounts the markers do not read', () => {
    const { getByTestId, getByText, getByDisplayValue } = renderBuilder(iciciCreditCardRows)
    fireEvent.press(getByTestId('statement-row-3'))
    fireEvent.press(getByText('Next'))
    fireEvent.changeText(getByDisplayValue('Dr.'), '')
    fireEvent.press(getByText('Next'))

    expect(getByText(/1 row has an amount Rose can't read/)).toBeTruthy()
  })

  it('starts an edit on the columns the template already has', () => {
    const hdfc = defaultTemplates.find((template) => template.id === 'hdfc-savings')!
    const { getByTestId, getByText, getByDisplayValue } = renderBuilder(hdfcSavingsRows, hdfc)

    expect(getByTestId('statement-row-6').props.accessibilityState).toEqual({ selected: true })
    fireEvent.press(getByText('Next'))
    fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 3 transactions')).toBeTruthy()
    expect(getByDisplayValue(hdfc.name)).toBeTruthy()
    expect(getByDisplayValue(hdfc.bank)).toBeTruthy()
  })
})
