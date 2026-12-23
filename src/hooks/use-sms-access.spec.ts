import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { act, renderHook } from '@testing-library/react-native'
import { useSmsAccess } from './use-sms-access'

jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const START = new Date(2026, 7, 18, 9, 30)

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

describe('useSmsAccess', () => {
  it('reads the access, and again when the user comes back', async () => {
    setAccess(false)
    const { result, rerender } = await renderHook((now: Date) => useSmsAccess(now), { initialProps: START })
    expect(result.current.granted).toBe(false)

    setAccess(true)
    await rerender(new Date(START.getTime() + 1000))
    expect(result.current.granted).toBe(true)
  })

  it('is not known until it has been read', async () => {
    jest.mocked(SMSPermissionService.checkPermission).mockReturnValue(new Promise(() => {}))
    const { result } = await renderHook(() => useSmsAccess(START))

    expect(result.current.granted).toBeUndefined()
  })

  it('checks it when told to, and gives the answer', async () => {
    setAccess(true)
    const { result } = await renderHook(() => useSmsAccess(START))
    setAccess(false)

    expect(await act(() => result.current.check())).toBe(false)
    expect(result.current.granted).toBe(false)
  })

  it.each([true, false])('asks for it, and gives the answer: %p', async (answer) => {
    setAccess(false)
    jest.mocked(allowSmsAccess).mockResolvedValue(answer)
    const { result } = await renderHook(() => useSmsAccess(START))

    expect(await act(() => result.current.allow())).toBe(answer)
    expect(result.current.granted).toBe(answer)
  })
})
