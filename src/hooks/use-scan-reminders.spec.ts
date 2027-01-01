import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { forgetLastPlan } from '@/services/reminders/plan-scan-reminders'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useScanReminders } from './use-scan-reminders'

jest.mock('@/utils/reminder/scan-reminders-on', () => ({ SCAN_REMINDERS_ON: true }))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/reminders/rose-reminders')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const NOW = new Date(2027, 0, 1, 12)

beforeEach(() => {
  forgetLastPlan()
  storage.clearAll()
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
})

it('asks Android once for a quick second tap on the switch', async () => {
  fakePhone.state = 'ask'
  fakePhone.answer = 'allowed'
  const { result } = await renderHook(() => useScanReminders(NOW, true))
  await waitFor(() => expect(result.current.notify).toBe('ask'))

  let results: unknown[] = []
  await act(async () => {
    results = await Promise.all([result.current.turnOn(), result.current.turnOn()])
  })

  expect(results).toEqual(['on', null])
  expect(fakeReminders.ask).toHaveBeenCalledTimes(1)
  expect(result.current.on).toBe(true)
})

it('shares the choice between two screens: a change shows in both at once', async () => {
  const settings = await renderHook(() => useScanReminders(NOW, true))
  const screen = await renderHook(() => useScanReminders(NOW, true))

  await act(async () => {
    await screen.result.current.turnOn()
  })
  await act(async () => screen.result.current.chooseRhythm('every-day'))

  expect(settings.result.current.on).toBe(true)
  expect(settings.result.current.rowState).toBe('every-day')
})

it('plans nothing until both states are known', async () => {
  await renderHook(() => useScanReminders(NOW, undefined))
  await waitFor(() => expect(fakeReminders.state).toHaveBeenCalled())

  expect(fakeReminders.plan).not.toHaveBeenCalled()
  expect(fakeReminders.clear).not.toHaveBeenCalled()
})

it('turns on, blocked, when Android’s state can’t be read at the tap', async () => {
  const { result } = await renderHook(() => useScanReminders(NOW, true))
  await waitFor(() => expect(result.current.notify).toBe('allowed'))
  fakeReminders.state.mockRejectedValueOnce(new Error('No activity'))

  let outcome: unknown
  await act(async () => {
    outcome = await result.current.turnOn()
  })

  expect(outcome).toBe('on')
  expect(result.current.on).toBe(true)
  expect(result.current.blocked).toBe(true)
})

it('remembers that reminders were turned on, for the result of a late scan', async () => {
  const { result } = await renderHook(() => useScanReminders(NOW, true))
  await waitFor(() => expect(result.current.notify).toBe('allowed'))
  expect(storage.getBoolean(MMKV_KEYS.REMINDERS.EVER_ON)).toBeUndefined()

  await act(async () => {
    await result.current.turnOn()
  })
  await act(async () => result.current.turnOff())

  expect(storage.getBoolean(MMKV_KEYS.REMINDERS.EVER_ON)).toBe(true)
})

it('does not remember it after Don’t allow', async () => {
  fakePhone.state = 'ask'
  fakePhone.answer = 'blocked'
  const { result } = await renderHook(() => useScanReminders(NOW, true))
  await waitFor(() => expect(result.current.notify).toBe('ask'))

  await act(async () => {
    await result.current.turnOn()
  })

  expect(storage.getBoolean(MMKV_KEYS.REMINDERS.EVER_ON)).toBeUndefined()
})

it('plans once for a change that two screens see, and again for the next change', async () => {
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, NOW.getTime())
  const settings = await renderHook(() => useScanReminders(NOW, true))
  const screen = await renderHook(() => useScanReminders(NOW, true))
  await waitFor(() => expect(screen.result.current.notify).toBe('allowed'))
  await act(async () => {
    await screen.result.current.turnOn()
  })
  await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))

  await act(async () => screen.result.current.chooseRhythm('every-day'))
  await waitFor(() => expect(fakePhone.planned).toHaveLength(14))
  await new Promise((resolve) => setImmediate(resolve))

  expect(fakeReminders.plan).toHaveBeenCalledTimes(2)
  expect(settings.result.current.rowState).toBe('every-day')
})
