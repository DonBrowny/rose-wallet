import type { StatementImport } from '@/db/schema'
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { Alert } from 'react-native'
import { StatementImportsScreen } from './statement-imports-screen'

const mockMutate = jest.fn()
let mockImports: StatementImport[] = []

jest.mock('@/hooks/use-statement-imports', () => ({
  useStatementImports: () => ({ data: mockImports, isLoading: false }),
  useUndoStatementImport: () => ({ mutate: mockMutate, isPending: false, variables: undefined }),
}))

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

describe('StatementImportsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockImports = []
  })

  it('says when there are no imports', async () => {
    const { getByText } = await render(<StatementImportsScreen />)

    expect(getByText('No statements imported yet.')).toBeTruthy()
  })

  it('undoes an import after asking', async () => {
    mockImports = [RECORD]
    const alert = jest.spyOn(Alert, 'alert')
    const { getByText } = await render(<StatementImportsScreen />)

    await fireEvent.press(getByText('Undo import'))
    expect(alert).toHaveBeenCalledWith(
      'Undo this import?',
      expect.stringContaining('removes the 12 transactions'),
      expect.any(Array)
    )
    expect(mockMutate).not.toHaveBeenCalled()

    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[]
    buttons.find((button) => button.text === 'Undo import')?.onPress?.()
    expect(mockMutate).toHaveBeenCalledWith(3, expect.any(Object))
  })
})
