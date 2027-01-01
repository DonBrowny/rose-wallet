import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { planScanReminders } from './plan-scan-reminders'

jest.mock('@/services/reminders/rose-reminders')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const shown = { at: 1, title: 'Last scan was on Fri, 14 Aug', text: 'Tap to scan your bank SMS.' }

function setSmsAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(() => {
  storage.clearAll()
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
  setSmsAccess(true)
  fakePhone.planned = [shown]
  fakePhone.shown = shown
})

it('plans while on, allowed and with SMS access, and leaves the shade alone', async () => {
  storage.set(MMKV_KEYS.REMINDERS.ON, true)

  await planScanReminders()

  expect(fakeReminders.plan).toHaveBeenCalledTimes(1)
  expect(fakeReminders.clear).not.toHaveBeenCalled()
  expect(fakePhone.shown).toBe(shown)
})

it.each<[string, () => void]>([
  ['off', () => {}],
  [
    'blocked by Android',
    () => {
      storage.set(MMKV_KEYS.REMINDERS.ON, true)
      fakePhone.state = 'blocked'
    },
  ],
  [
    'not asked yet',
    () => {
      storage.set(MMKV_KEYS.REMINDERS.ON, true)
      fakePhone.state = 'ask'
    },
  ],
  [
    'without SMS access',
    () => {
      storage.set(MMKV_KEYS.REMINDERS.ON, true)
      setSmsAccess(false)
    },
  ],
  [
    'in a build that can’t remind',
    () => {
      storage.set(MMKV_KEYS.REMINDERS.ON, true)
      fakePhone.isAvailable = false
    },
  ],
])('plans nothing and takes a reminder out of the shade when %s', async (_, arrange) => {
  arrange()

  await planScanReminders()

  expect(fakeReminders.plan).not.toHaveBeenCalled()
  expect(fakePhone.planned).toEqual([])
  expect(fakePhone.shown).toBeUndefined()
})

it('plans one at a time, in order, so that the last change wins', async () => {
  storage.set(MMKV_KEYS.REMINDERS.ON, true)
  let release = () => {}
  fakeReminders.plan.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)))

  const first = planScanReminders()
  await Promise.resolve()
  storage.set(MMKV_KEYS.REMINDERS.ON, false)
  const second = planScanReminders()
  await new Promise((resolve) => setImmediate(resolve))
  expect(fakeReminders.clear).not.toHaveBeenCalled()

  release()
  await Promise.all([first, second])
  expect(fakeReminders.clear).toHaveBeenCalledTimes(1)
})

it('goes on after a plan that failed', async () => {
  storage.set(MMKV_KEYS.REMINDERS.ON, true)
  fakeReminders.plan.mockRejectedValueOnce(new Error('No room'))

  await expect(planScanReminders()).rejects.toThrow('No room')
  await expect(planScanReminders()).resolves.toBeUndefined()
})
