import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { useChangeFormatStatus } from './use-change-format-status'

jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')

const queryClient = new QueryClient()
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

beforeEach(() => jest.mocked(setMessageFormatStatus).mockReset())

// The toast and its Undo are tested on the screens.
describe('useChangeFormatStatus', () => {
  const format = { id: 2, status: 'approved' } as const

  it('changes the format once for two taps in a row, and only the first says it did', async () => {
    const { result } = await renderHook(() => useChangeFormatStatus(), { wrapper })

    const changed = await act(() =>
      Promise.all([
        result.current(format, 'rejected', 'Format ignored'),
        result.current(format, 'rejected', 'Format ignored'),
      ])
    )

    expect(changed).toEqual([true, false])
    expect(setMessageFormatStatus).toHaveBeenCalledTimes(1)
  })

  it('can be tried again after a failure', async () => {
    jest.mocked(setMessageFormatStatus).mockRejectedValueOnce(new Error('disk'))
    const { result } = await renderHook(() => useChangeFormatStatus(), { wrapper })

    expect(await act(() => result.current(format, 'rejected', 'Format ignored'))).toBe(false)
    expect(await act(() => result.current(format, 'rejected', 'Format ignored'))).toBe(true)
  })
})
