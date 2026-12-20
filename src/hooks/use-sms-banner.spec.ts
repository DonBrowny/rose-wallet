import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook } from '@testing-library/react-native'
import { useSmsBanner } from './use-sms-banner'

jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const DAY = 24 * 60 * 60 * 1000
const START = new Date(2026, 7, 18, 9, 30)

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

function renderBanner() {
  return renderHook((now: Date) => useSmsBanner(now), { initialProps: START })
}

beforeEach(() => {
  jest.useFakeTimers({ now: START })
  storage.remove(MMKV_KEYS.SMS.BANNER_DISMISSED_AT)
  storage.remove(MMKV_KEYS.SMS.BANNER_DISMISS_COUNT)
  setAccess(false)
})

afterEach(() => jest.useRealTimers())

describe('useSmsBanner', () => {
  it('shows when SMS access is off, not when it is on', async () => {
    expect((await renderBanner()).result.current.visible).toBe(true)
    setAccess(true)
    expect((await renderBanner()).result.current.visible).toBe(false)
  })

  it('checks again when the user comes back, as from the settings', async () => {
    const { result, rerender } = await renderBanner()
    setAccess(true)
    await rerender(new Date(START.getTime() + 1000))
    expect(result.current.visible).toBe(false)
  })

  it('goes once access is allowed, and stays when it is refused', async () => {
    const { result } = await renderBanner()
    jest.mocked(allowSmsAccess).mockResolvedValueOnce(false)
    await act(() => result.current.allow())
    expect(result.current.visible).toBe(true)

    jest.mocked(allowSmsAccess).mockResolvedValueOnce(true)
    await act(() => result.current.allow())
    expect(result.current.visible).toBe(false)
  })

  it('hides for 7 days after Not now, and for good after the third', async () => {
    const { result, rerender } = await renderBanner()
    let time = START.getTime()

    for (const returns of [true, true, false]) {
      await act(() => result.current.dismiss())
      expect(result.current.visible).toBe(false)

      await rerender(new Date(time + 7 * DAY - 1))
      expect(result.current.visible).toBe(false)

      time += 7 * DAY
      jest.setSystemTime(time)
      await rerender(new Date(time))
      expect(result.current.visible).toBe(returns)
    }
  })
})
