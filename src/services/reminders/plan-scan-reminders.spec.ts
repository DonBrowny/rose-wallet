import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { forgetLastPlan, planScanReminders } from './plan-scan-reminders'

jest.mock('@/services/reminders/rose-reminders')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const shown = { at: 1, title: 'Last scan was on Fri, 14 Aug', text: 'Tap to scan your bank SMS.' }

function setSmsAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(() => {
  forgetLastPlan()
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

describe('what it plans (#294)', () => {
  const NOW = new Date(2026, 7, 14, 20, 30)

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] })
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, new Date(2026, 7, 14, 20, 0).getTime())
  })

  afterEach(() => jest.useRealTimers())

  it('plans the reminder of a gap from the last scan that read the inbox', async () => {
    await planScanReminders()

    expect(fakePhone.planned).toEqual([
      {
        at: new Date(2026, 7, 17, 21, 0).getTime(),
        title: 'Last scan was on Fri, 14 Aug',
        text: 'Tap to scan your bank SMS.',
      },
    ])
  })

  it('plans fourteen with Every day, at the chosen time', async () => {
    storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
    storage.set(MMKV_KEYS.REMINDERS.TIME, 7 * 60 + 30)

    await planScanReminders()

    expect(fakePhone.planned).toHaveLength(14)
    expect(new Date(fakePhone.planned[0].at)).toEqual(new Date(2026, 7, 15, 7, 30))
  })

  it('plans nothing before a first scan', async () => {
    storage.remove(MMKV_KEYS.SMS.LAST_READ_AT)

    await planScanReminders()

    expect(fakeReminders.plan).toHaveBeenCalledWith([], expect.any(String))
    expect(fakePhone.planned).toEqual([])
  })

  it('sends the same plan once: two screens planning for one change, or a return to the front that changed nothing', async () => {
    await Promise.all([planScanReminders(), planScanReminders()])
    await planScanReminders()

    expect(fakeReminders.plan).toHaveBeenCalledTimes(1)
  })

  it('sends a changed plan: the time, the rhythm, the last scan', async () => {
    await planScanReminders()
    storage.set(MMKV_KEYS.REMINDERS.TIME, 20 * 60)
    await planScanReminders()
    storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
    await planScanReminders()
    // The last scan read as of another day: the titles name it.
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, new Date(2026, 7, 13, 10, 0).getTime())
    await planScanReminders()

    expect(fakeReminders.plan).toHaveBeenCalledTimes(4)
  })

  it('clears once, and again only after something else was planned', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, false)
    await planScanReminders()
    await planScanReminders()
    expect(fakeReminders.clear).toHaveBeenCalledTimes(1)

    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    await planScanReminders()
    storage.set(MMKV_KEYS.REMINDERS.ON, false)
    await planScanReminders()
    expect(fakeReminders.clear).toHaveBeenCalledTimes(2)
  })

  it('after a scan, takes the reminder out of the shade and plans again, also when the plan is the same', async () => {
    await planScanReminders()

    await planScanReminders({ clearShade: true })

    expect(fakePhone.shown).toBeUndefined()
    expect(fakeReminders.plan).toHaveBeenCalledTimes(2)
    expect(fakePhone.planned).toHaveLength(1)
  })

  it('after a scan while reminders are off, takes the reminder out of the shade', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, false)
    await planScanReminders()
    fakePhone.shown = shown

    await planScanReminders({ clearShade: true })

    expect(fakePhone.shown).toBeUndefined()
  })

  it('after a scan, takes the reminder out of the shade also when Android’s state can’t be read', async () => {
    fakeReminders.state.mockRejectedValueOnce(new Error('No activity'))

    await expect(planScanReminders({ clearShade: true })).rejects.toThrow('No activity')

    expect(fakePhone.shown).toBeUndefined()
  })

  it('tries the same plan again after it failed', async () => {
    fakeReminders.plan.mockRejectedValueOnce(new Error('No room'))

    await expect(planScanReminders()).rejects.toThrow('No room')
    await planScanReminders()

    expect(fakeReminders.plan).toHaveBeenCalledTimes(2)
  })
})
