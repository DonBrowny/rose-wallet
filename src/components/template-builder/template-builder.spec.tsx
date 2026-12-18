import { defaultTemplates } from '@/utils/statement/default-templates'
import { hdfcSavingsRows, iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { TemplateBuilder } from './template-builder'

// Synthetic statements only (see statement-fixtures.ts).

async function renderBuilder(rows: StatementCell[][], base: StatementTemplate | null = null) {
  const onSave = jest.fn().mockResolvedValue(undefined)
  const onCancel = jest.fn()
  const utils = await render(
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
  it('highlights header-like rows and waits for one to be tapped', async () => {
    const { getByTestId, getByText, getByRole, onCancel } = await renderBuilder(hdfcSavingsRows)

    expect(getByText('Intro text')).toBeTruthy()
    expect(getByTestId('statement-row-6').props.accessibilityHint).toBe('Looks like a header row')
    expect(getByTestId('statement-row-0').props.accessibilityHint).toBeUndefined()
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(true)

    await fireEvent.press(getByTestId('statement-row-6'))
    expect(getByTestId('statement-row-6').props.accessibilityState).toEqual({ selected: true })
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(false)

    await fireEvent.press(getByText('Cancel'))
    expect(onCancel).toHaveBeenCalled()
  })

  it('asks how ambiguous dates are written before going on', async () => {
    const { getByTestId, getByText, getByRole } = await renderBuilder(hdfcSavingsRows)
    await fireEvent.press(getByTestId('statement-row-6'))
    await fireEvent.press(getByText('Next'))

    expect(getByText('Choose how the dates are written.')).toBeTruthy()
    expect(isDisabled(getByRole('button', { name: 'Next' }))).toBe(true)

    await fireEvent.press(getByText('Day first: 02/04/24 is 2 Apr 2024'))
    expect(getByText('Month first: 02/04/24 is 4 Feb 2024')).toBeTruthy()
    await fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 3 transactions')).toBeTruthy()
  })

  it('lets the user change what a column holds, and lists what is missing', async () => {
    const { getByTestId, getByText, getAllByText } = await renderBuilder(hdfcSavingsRows)
    await fireEvent.press(getByTestId('statement-row-6'))
    await fireEvent.press(getByText('Next'))

    // Narration is the second column: its Description chip is selected; tapping it clears it
    await fireEvent.press(getAllByText('Description')[1])
    expect(getByText('Mark the description column.')).toBeTruthy()
  })

  it('shows what the template reads, and saves it with the name and bank typed', async () => {
    const { getByTestId, getByText, getByPlaceholderText, getByRole, onSave } = await renderBuilder(iciciCreditCardRows)
    await fireEvent.press(getByTestId('statement-row-3'))
    await fireEvent.press(getByText('Next'))
    expect(getByText('Credits end with')).toBeTruthy()
    await fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 4 transactions')).toBeTruthy()
    expect(getByText('SAMPLE ONLINE STORE MUMBAI IN')).toBeTruthy()
    expect(getByText('+₹5,000.00')).toBeTruthy()
    expect(isDisabled(getByRole('button', { name: 'Save it' }))).toBe(true)

    await fireEvent.changeText(getByPlaceholderText('e.g. Savings account'), 'Rewards card')
    await fireEvent.changeText(getByPlaceholderText('e.g. Example Bank'), 'Example Bank')
    await act(async () => await fireEvent.press(getByText('Save it')))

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

  it('warns about amounts the markers do not read', async () => {
    const { getByTestId, getByText, getByDisplayValue } = await renderBuilder(iciciCreditCardRows)
    await fireEvent.press(getByTestId('statement-row-3'))
    await fireEvent.press(getByText('Next'))
    await fireEvent.changeText(getByDisplayValue('Dr.'), '')
    await fireEvent.press(getByText('Next'))

    expect(getByText(/1 row has an amount Rose can't read/)).toBeTruthy()
  })

  it('starts an edit on the columns the template already has', async () => {
    const hdfc = defaultTemplates.find((template) => template.id === 'hdfc-savings')!
    const { getByTestId, getByText, getByDisplayValue } = await renderBuilder(hdfcSavingsRows, hdfc)

    expect(getByTestId('statement-row-6').props.accessibilityState).toEqual({ selected: true })
    await fireEvent.press(getByText('Next'))
    await fireEvent.press(getByText('Next'))

    expect(getByText('Rose read 3 transactions')).toBeTruthy()
    expect(getByDisplayValue(hdfc.name)).toBeTruthy()
    expect(getByDisplayValue(hdfc.bank)).toBeTruthy()
  })
})
