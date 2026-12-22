import { exportExpensesCsv } from '@/services/export/export-expenses-csv'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import React from 'react'
import { EXPORT_FAILED_MESSAGE, exportedMessage, NOTHING_TO_EXPORT_MESSAGE, useExportCsv } from './use-export-csv'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn(() => 'db') }))
jest.mock('@/services/export/export-expenses-csv', () => ({ exportExpensesCsv: jest.fn() }))
jest.mock('@/ui/molecules/toast/toast-host', () => ({ showToast: jest.fn() }))

async function renderExport() {
  // Infinite gcTime so no garbage-collection timer keeps jest from exiting.
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(() => useExportCsv(), { wrapper })
}

beforeEach(() => jest.clearAllMocks())

describe('useExportCsv', () => {
  it('exports from the database and says how many rows went out', async () => {
    jest.mocked(exportExpensesCsv).mockResolvedValue(1520)
    const { result } = await renderExport()

    await act(async () => result.current.exportCsv())

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: 'Exported 1,520 rows as CSV' }))
    expect(exportExpensesCsv).toHaveBeenCalledWith('db', expect.any(Date))
    expect(result.current.isExporting).toBe(false)
  })

  it('says when there is nothing to export', async () => {
    jest.mocked(exportExpensesCsv).mockResolvedValue(0)
    const { result } = await renderExport()

    await act(async () => result.current.exportCsv())

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: NOTHING_TO_EXPORT_MESSAGE }))
  })

  it('warns when the export fails', async () => {
    jest.mocked(exportExpensesCsv).mockRejectedValue(new Error('disk full'))
    const { result } = await renderExport()

    await act(async () => result.current.exportCsv())

    await waitFor(() => expect(showToast).toHaveBeenCalledWith({ message: EXPORT_FAILED_MESSAGE, tone: 'warning' }))
  })

  it('is busy while the share sheet is open, and ignores a second tap', async () => {
    let finish: (rows: number) => void = () => {}
    jest.mocked(exportExpensesCsv).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { result } = await renderExport()

    await act(async () => result.current.exportCsv())
    await waitFor(() => expect(result.current.isExporting).toBe(true))
    await act(async () => result.current.exportCsv())

    expect(exportExpensesCsv).toHaveBeenCalledTimes(1)
    await act(async () => finish(3))
    await waitFor(() => expect(result.current.isExporting).toBe(false))
  })
})

describe('exportedMessage', () => {
  it('counts one row and many', () => {
    expect(exportedMessage(1)).toBe('Exported 1 row as CSV')
    expect(exportedMessage(123456)).toBe('Exported 1,23,456 rows as CSV')
  })
})
