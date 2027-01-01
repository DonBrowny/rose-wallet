import { fakePhone, fakeReminders, passTime, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { UnistylesRuntime } from 'react-native-unistyles'
import { light } from '@/theme/light'
import {
  askToNotify,
  canRemind,
  clearReminders,
  notificationState,
  openNotificationSettings,
  pickTime,
  planReminders,
  plannedReminders,
  REMINDER_COLOR,
  RemindersUnavailableError,
  wasOpenedByReminder,
} from './reminders'

jest.mock('@/services/reminders/rose-reminders')

const NOW = Date.UTC(2027, 0, 1, 15, 30)
const reminder = (minutes: number, title = `In ${minutes} minutes`) => ({
  at: NOW + minutes * 60_000,
  title,
  text: 'Tap to scan your bank SMS.',
})

beforeEach(() => {
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
})

describe('asking Android', () => {
  it.each(['allowed', 'ask', 'blocked'] as const)('gives the state as Android says it: %s', async (state) => {
    fakePhone.state = state

    expect(await notificationState()).toBe(state)
  })

  it('takes a state it does not know for blocked', async () => {
    fakeReminders.state.mockResolvedValueOnce('denied' as never)

    expect(await notificationState()).toBe('blocked')
  })

  it('asks, and gives the state after the answer', async () => {
    fakePhone.state = 'ask'
    fakePhone.answer = 'allowed'

    expect(await askToNotify()).toBe('allowed')
    expect(fakeReminders.ask).toHaveBeenCalledTimes(1)
  })

  it('gives blocked after "Don’t allow" the second time', async () => {
    fakePhone.state = 'ask'
    fakePhone.answer = 'blocked'

    expect(await askToNotify()).toBe('blocked')
  })

  it('opens Android’s settings of Rose’s notifications', async () => {
    await openNotificationSettings()

    expect(fakeReminders.openSettings).toHaveBeenCalledTimes(1)
  })
})

describe('planning', () => {
  it('plans the reminders with Light’s brand colour, in every theme', async () => {
    await planReminders([reminder(10)])

    expect(REMINDER_COLOR).toBe(light.colors.brand)
    expect(fakeReminders.plan).toHaveBeenCalledWith([reminder(10)], light.colors.brand)
  })

  it('replaces everything that was planned, and lists what is planned by moment', async () => {
    await planReminders([reminder(60), reminder(30)])
    await planReminders([reminder(90), reminder(20)])

    expect(await plannedReminders()).toEqual([reminder(20), reminder(90)])
  })

  it('shows one at a time: a second takes the place of the first', async () => {
    await planReminders([reminder(1, 'First'), reminder(2, 'Second')])
    passTime(NOW + 3 * 60_000)

    expect(fakePhone.shown?.title).toBe('Second')
    expect(await plannedReminders()).toEqual([])
  })

  it('clears what is planned and what is in the shade', async () => {
    await planReminders([reminder(1), reminder(60)])
    passTime(NOW + 2 * 60_000)
    await clearReminders()

    expect(await plannedReminders()).toEqual([])
    expect(fakePhone.shown).toBeUndefined()
  })

  it.each([
    ['no moment', { ...reminder(1), at: Number.NaN }],
    ['a moment that is no whole millisecond', { ...reminder(1), at: NOW + 0.5 }],
    ['a moment before 1970', { ...reminder(1), at: -1 }],
    ['no title', { ...reminder(1), title: ' ' }],
    ['no text', { ...reminder(1), text: '' }],
  ])('plans nothing for a reminder with %s', async (_, wrong) => {
    await planReminders([reminder(5)])

    await expect(planReminders([reminder(1), wrong])).rejects.toThrow()
    expect(await plannedReminders()).toEqual([reminder(5)])
  })

  it('is blocked in a build that does not declare the permission, also where Android would say allowed', async () => {
    // Before Android 13 an app needs no permission to notify, so Android alone would say "allowed" in a store build.
    fakePhone.isAvailable = false
    fakePhone.state = 'allowed'

    expect(await notificationState()).toBe('blocked')
    expect(await askToNotify()).toBe('blocked')
    expect(fakeReminders.ask).not.toHaveBeenCalled()
  })

  it('plans nothing in a build that does not declare the permission, as a store build until #295', async () => {
    fakePhone.isAvailable = false

    expect(canRemind()).toBe(false)
    await expect(planReminders([reminder(1)])).rejects.toBeInstanceOf(RemindersUnavailableError)
    expect(fakeReminders.plan).not.toHaveBeenCalled()
  })
})

describe('the tap', () => {
  it('says once that Rose was opened by its reminder', async () => {
    fakePhone.openedByReminder = true

    expect(await wasOpenedByReminder()).toBe(true)
    expect(await wasOpenedByReminder()).toBe(false)
  })
})

describe('the time picker', () => {
  // The mock of Unistyles has no themeName: the phone's runtime names the theme it draws.
  beforeEach(() => Object.assign(UnistylesRuntime, { themeName: undefined }))
  afterEach(() => {
    jest.restoreAllMocks()
    delete (UnistylesRuntime as { themeName?: string }).themeName
  })

  it('gives the chosen time', async () => {
    fakePhone.picked = { hour: 21, minute: 30 }

    expect(await pickTime({ hour: 21, minute: 0 })).toEqual({ hour: 21, minute: 30 })
    expect(fakeReminders.pickTime).toHaveBeenCalledWith(21, 0, 'light')
  })

  it.each(['light', 'dark', 'extraDark'] as const)('is drawn in %s while the app is', async (name) => {
    jest.replaceProperty(UnistylesRuntime, 'themeName', name)
    await pickTime({ hour: 21, minute: 0 })
    expect(fakeReminders.pickTime).toHaveBeenCalledWith(21, 0, name)
  })

  it('opens Android’s own picker in a build whose module takes no theme', async () => {
    fakeReminders.pickTime.mockRejectedValueOnce(new Error('Received 3 arguments, but 2 was expected'))
    fakePhone.picked = { hour: 22, minute: 0 }

    expect(await pickTime({ hour: 21, minute: 0 })).toEqual({ hour: 22, minute: 0 })
    expect(fakeReminders.pickTime).toHaveBeenLastCalledWith(21, 0)
  })

  it('rejects when the picker fails with two arguments as well', async () => {
    fakeReminders.pickTime
      .mockRejectedValueOnce(new Error('No activity'))
      .mockRejectedValueOnce(new Error('No activity'))

    await expect(pickTime({ hour: 21, minute: 0 })).rejects.toThrow('No activity')
    expect(fakeReminders.pickTime).toHaveBeenCalledTimes(2)
  })

  it('gives nothing when it is closed', async () => {
    expect(await pickTime({ hour: 9, minute: 0 })).toBeNull()
  })

  it.each([
    { hour: 24, minute: 0 },
    { hour: -1, minute: 0 },
    { hour: 9, minute: 60 },
    { hour: 9.5, minute: 0 },
  ])('shows no picker for $hour:$minute', async (time) => {
    await expect(pickTime(time)).rejects.toThrow('no time of day')
    expect(fakeReminders.pickTime).not.toHaveBeenCalled()
  })
})

describe('a build without the module', () => {
  beforeEach(() => jest.mocked(nativeReminders).mockReturnValue(null))

  it('can’t remind, and is blocked', async () => {
    expect(canRemind()).toBe(false)
    expect(await notificationState()).toBe('blocked')
    expect(await askToNotify()).toBe('blocked')
  })

  it('plans nothing, has nothing planned, and was never opened by a reminder', async () => {
    await expect(planReminders([reminder(1)])).rejects.toBeInstanceOf(RemindersUnavailableError)
    expect(await plannedReminders()).toEqual([])
    expect(await wasOpenedByReminder()).toBe(false)
  })

  it('does nothing on Clear and on Open settings, and its time picker gives nothing', async () => {
    await expect(clearReminders()).resolves.toBeUndefined()
    await expect(openNotificationSettings()).resolves.toBeUndefined()
    expect(await pickTime({ hour: 21, minute: 0 })).toBeNull()
  })
})
