import { scanMessages } from '@/services/sms-parsing/scan-messages'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { useScanMessages, useScanStore } from './use-scan-messages'

jest.mock('@/services/sms-parsing/scan-messages', () => ({ scanMessages: jest.fn() }))
jest.mock('rose-sms-reader', () => ({}))

function wrapperOf(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

beforeEach(() => useScanStore.setState({ status: 'idle', hasResult: false }))

it.each([
  ['it added nothing', { inbox: 'read', hasResult: false }],
  ['it added some', { inbox: 'read', hasResult: true }],
] as const)('reads the message formats again after a scan, when %s: it drafts them (#281)', async (_, result) => {
  jest.mocked(scanMessages).mockResolvedValue(result)
  const queryClient = new QueryClient()
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
  const { result: scan } = await renderHook(() => useScanMessages(), { wrapper: wrapperOf(queryClient) })

  await act(() => scan.current())

  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['message-formats'] })
  expect(useScanStore.getState()).toEqual({ status: 'read', hasResult: result.hasResult })
})
