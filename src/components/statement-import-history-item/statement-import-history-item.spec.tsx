import type { StatementImport } from '@/db/schema'
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementImportHistoryItem } from './statement-import-history-item'

const RECORD: StatementImport = {
  id: 3,
  templateId: 'example-savings',
  templateName: 'Example Savings',
  bank: 'Example Bank',
  account: '4321',
  fileName: 'statement.xls',
  periodStart: new Date(2026, 2, 2, 12),
  periodEnd: new Date(2026, 2, 31, 12),
  rowCount: 42,
  insertedCount: 12,
  duplicateCount: 30,
  importedAt: new Date(2026, 3, 2, 18),
}

describe('StatementImportHistoryItem', () => {
  it('shows what the import was and what it added', async () => {
    const { getByText } = await render(
      <StatementImportHistoryItem
        record={RECORD}
        isUndoing={false}
        onUndo={jest.fn()}
      />
    )

    expect(getByText('Example Savings •••• 4321')).toBeTruthy()
    expect(getByText('statement.xls')).toBeTruthy()
    expect(getByText('2 Mar – 31 Mar 2026')).toBeTruthy()
    expect(getByText('12 added, 30 already in Rose · imported 2 Apr 2026')).toBeTruthy()
  })

  it('undoes the import', async () => {
    const onUndo = jest.fn()
    const { getByText } = await render(
      <StatementImportHistoryItem
        record={{ ...RECORD, account: null }}
        isUndoing={false}
        onUndo={onUndo}
      />
    )

    expect(getByText('Example Savings')).toBeTruthy()
    await fireEvent.press(getByText('Undo import'))
    expect(onUndo).toHaveBeenCalled()
  })
})
