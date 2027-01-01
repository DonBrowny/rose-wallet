import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { NOT_ALLOWED_TOAST } from '@/ui/organisms/scan-reminders-view/scan-reminders-view'
import { forgetLastPlan } from '@/services/reminders/plan-scan-reminders'
import { storage } from '@/utils/mmkv/storage'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { ScanRemindersScreen } from './scan-reminders-screen'

const mockRouter = { back: jest.fn() }
let mockIsOn = true

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('@/utils/reminder/scan-reminders-on', () => ({
  get SCAN_REMINDERS_ON() {
    return mockIsOn
  },
}))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/reminders/rose-reminders')
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

const NBSP = '\u00A0'
const SWITCH = 'Remind me to scan, A notification, around the time you choose'
const EVERY_DAY = 'Every day, Not on a day you have scanned. Stops after two weeks if you don’t open Rose.'
const inShade = { at: 1, title: 'Last scan was on Fri, 14 Aug', text: 'Tap to scan your bank SMS.' }

let smsGranted = true
let appStateListener: ((state: AppStateStatus) => void) | undefined

beforeEach(() => {
  jest.clearAllMocks()
  forgetLastPlan()
  storage.clearAll()
  mockIsOn = true
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
  smsGranted = true
  jest
    .mocked(SMSPermissionService.checkPermission)
    .mockImplementation(async () => ({ granted: smsGranted, canAskAgain: true, message: '' }))
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appStateListener = listener
    return { remove: jest.fn() }
  })
})

const theSwitch = () => screen.getByRole('switch', { name: SWITCH })
const isOn = () => theSwitch().props.accessibilityState.checked
const kept = () => storage.getBoolean(MMKV_KEYS.REMINDERS.ON)

async function open() {
  await render(<ScanRemindersScreen />)
  await waitFor(() => expect(fakeReminders.state).toHaveBeenCalled())
  // Planned (or cleared) once both states are known.
  await waitFor(() => expect(fakeReminders.clear.mock.calls.length + fakeReminders.plan.mock.calls.length).toBe(1))
}

/** The app comes back to the front, as after Android's settings. */
async function comeBack() {
  await act(async () => appStateListener?.('active'))
}

async function turnOn() {
  await fireEvent.press(theSwitch())
  await waitFor(() => expect(fakeReminders.state.mock.calls.length).toBeGreaterThan(1))
}

describe('the switch', () => {
  it('is on when Rose may notify, and the reminders are planned', async () => {
    await open()

    await turnOn()

    await waitFor(() => expect(isOn()).toBe(true))
    expect(kept()).toBe(true)
    expect(fakeReminders.ask).not.toHaveBeenCalled()
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalled())
    expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull()
  })

  it('asks Android where it still asks, and Allow turns it on', async () => {
    fakePhone.state = 'ask'
    fakePhone.answer = 'allowed'
    await open()

    await turnOn()

    await waitFor(() => expect(isOn()).toBe(true))
    expect(fakeReminders.ask).toHaveBeenCalledTimes(1)
    expect(showToast).not.toHaveBeenCalled()
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalled())
  })

  it('stays off after Don’t allow, and the toast says why', async () => {
    fakePhone.state = 'ask'
    fakePhone.answer = 'blocked'
    await open()

    await turnOn()

    await waitFor(() => expect(showToast).toHaveBeenCalledWith(NOT_ALLOWED_TOAST))
    expect(isOn()).toBe(false)
    expect(kept()).toBeUndefined()
    expect(fakeReminders.plan).not.toHaveBeenCalled()
    expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull()
  })

  it('stays off when Android’s question is closed without an answer', async () => {
    fakePhone.state = 'ask'
    fakePhone.answer = 'ask'
    await open()

    await turnOn()

    await waitFor(() => expect(showToast).toHaveBeenCalledWith(NOT_ALLOWED_TOAST))
    expect(isOn()).toBe(false)
  })

  it('is kept as on where Android no longer asks, with the notice, and nothing is planned', async () => {
    fakePhone.state = 'blocked'
    await open()

    await turnOn()

    await waitFor(() => expect(isOn()).toBe(true))
    expect(kept()).toBe(true)
    expect(fakeReminders.ask).not.toHaveBeenCalled()
    expect(showToast).not.toHaveBeenCalled()
    expect(screen.getByTestId('scan-reminders-blocked')).toBeOnTheScreen()
    expect(screen.getByText('Notifications are off for Rose')).toBeOnTheScreen()
    expect(fakeReminders.plan).not.toHaveBeenCalled()
  })

  it('shows the notice when notifications were turned off later in Android’s settings', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    await open()
    expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull()

    fakePhone.state = 'blocked'
    fakePhone.shown = inShade
    await comeBack()

    expect(await screen.findByTestId('scan-reminders-blocked')).toBeOnTheScreen()
    expect(isOn()).toBe(true)
    await waitFor(() => expect(fakePhone.shown).toBeUndefined())
  })

  it('opens Android’s settings from the notice; back with notifications allowed, the notice goes and they are planned', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    fakePhone.state = 'blocked'
    await open()

    await fireEvent.press(screen.getByTestId('scan-reminders-blocked-open'))
    expect(fakeReminders.openSettings).toHaveBeenCalledTimes(1)
    expect(fakeReminders.plan).not.toHaveBeenCalled()

    fakePhone.state = 'allowed'
    await comeBack()

    await waitFor(() => expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull())
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))
  })

  it('asks Android from the notice where it asks again (the permission was reset), and does not open settings', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    fakePhone.state = 'ask'
    fakePhone.answer = 'allowed'
    await open()
    expect(screen.getByTestId('scan-reminders-blocked')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('scan-reminders-blocked-open'))

    await waitFor(() => expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull())
    expect(fakeReminders.ask).toHaveBeenCalledTimes(1)
    expect(fakeReminders.openSettings).not.toHaveBeenCalled()
  })

  it('turned off: off, nothing planned, and a reminder in the shade is taken out', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    await open()
    fakePhone.shown = inShade
    fakePhone.planned = [inShade]

    await fireEvent.press(theSwitch())

    expect(isOn()).toBe(false)
    expect(kept()).toBe(false)
    await waitFor(() => expect(fakeReminders.clear).toHaveBeenCalled())
    expect(fakePhone.shown).toBeUndefined()
    expect(fakePhone.planned).toEqual([])
    expect(screen.queryByTestId('scan-reminders-when')).toBeNull()
  })
})

describe('the rhythm and the time', () => {
  beforeEach(() => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    // A scan two days ago: a change of the rhythm or the time changes what is planned.
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now() - 2 * 24 * 60 * 60 * 1000)
  })

  it('chooses a rhythm with a tap, keeps it, and plans again', async () => {
    await open()

    await fireEvent.press(screen.getByRole('radio', { name: EVERY_DAY }))

    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
    expect(storage.getString(MMKV_KEYS.REMINDERS.RHYTHM)).toBe('every-day')
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(2))
  })

  it('opens Android’s time picker at the kept time, and keeps the chosen one', async () => {
    fakePhone.picked = { hour: 7, minute: 5 }
    await open()
    expect(screen.getByText(`Around 9:00${NBSP}PM`)).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('scan-reminders-time'))

    expect(fakeReminders.pickTime).toHaveBeenCalledWith(21, 0, 'light')
    expect(await screen.findByText(`Around 7:05${NBSP}AM`)).toBeOnTheScreen()
    expect(storage.getNumber(MMKV_KEYS.REMINDERS.TIME)).toBe(7 * 60 + 5)
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(2))
  })

  it('keeps the time, and says why in the log, when the time picker can’t open', async () => {
    fakeReminders.pickTime
      .mockRejectedValueOnce(new Error('No activity'))
      .mockRejectedValueOnce(new Error('No activity'))
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await open()

    await fireEvent.press(screen.getByTestId('scan-reminders-time'))

    await waitFor(() => expect(warn).toHaveBeenCalledWith('The time picker did not open', expect.any(Error)))
    expect(screen.getByText(`Around 9:00${NBSP}PM`)).toBeOnTheScreen()
    expect(storage.getNumber(MMKV_KEYS.REMINDERS.TIME)).toBeUndefined()
    warn.mockRestore()
  })

  it('changes nothing when the time picker is closed', async () => {
    storage.set(MMKV_KEYS.REMINDERS.TIME, 22 * 60 + 30)
    await open()

    await fireEvent.press(screen.getByTestId('scan-reminders-time'))

    expect(fakeReminders.pickTime).toHaveBeenCalledWith(22, 30, 'light')
    expect(screen.getByText(`Around 10:30${NBSP}PM`)).toBeOnTheScreen()
    expect(storage.getNumber(MMKV_KEYS.REMINDERS.TIME)).toBe(22 * 60 + 30)
    expect(fakeReminders.plan).toHaveBeenCalledTimes(1)
  })

  it('keeps the rhythm and the time while it is off, for the next time it is turned on', async () => {
    storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
    storage.set(MMKV_KEYS.REMINDERS.TIME, 6 * 60)
    await open()

    await fireEvent.press(theSwitch())
    expect(screen.queryByTestId('scan-reminders-when')).toBeNull()
    await fireEvent.press(theSwitch())

    await waitFor(() => expect(isOn()).toBe(true))
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByText(`Around 6:00${NBSP}AM`)).toBeOnTheScreen()
  })

  it('shows what was chosen after the app is closed and opened again', async () => {
    storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
    storage.set(MMKV_KEYS.REMINDERS.TIME, 20 * 60 + 15)

    await open()

    expect(isOn()).toBe(true)
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByText(`Around 8:15${NBSP}PM`)).toBeOnTheScreen()
  })
})

describe('without SMS access', () => {
  beforeEach(() => {
    smsGranted = false
  })

  it('with reminders on: the switch stays on, disabled, nothing is sent, and the link is there', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    fakePhone.shown = inShade
    await open()

    expect(theSwitch().props.accessibilityState).toMatchObject({ checked: true, disabled: true })
    expect(screen.queryByTestId('scan-reminders-when')).toBeNull()
    expect(screen.getByTestId('scan-reminders-no-sms')).toBeOnTheScreen()
    expect(fakeReminders.plan).not.toHaveBeenCalled()
    expect(fakePhone.shown).toBeUndefined()
  })

  it('with reminders off: the switch stays off, disabled, and a tap changes nothing', async () => {
    await open()

    expect(theSwitch().props.accessibilityState).toMatchObject({ checked: false, disabled: true })
    await fireEvent.press(theSwitch())
    expect(kept()).toBeUndefined()
    expect(fakeReminders.ask).not.toHaveBeenCalled()
  })

  it('"Allow SMS access" does what the SMS access row does, and with access back they are planned as chosen', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
    jest.mocked(allowSmsAccess).mockImplementation(async () => {
      smsGranted = true
      return true
    })
    await open()

    await fireEvent.press(screen.getByText('Allow SMS access'))

    expect(allowSmsAccess).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(theSwitch().props.accessibilityState).toMatchObject({ checked: true, disabled: false }))
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))
  })

  it('plans them again when access was given in Android’s settings and Rose comes back', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    await open()

    smsGranted = true
    await comeBack()

    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))
  })
})

describe('in a build without scan reminders', () => {
  it('shows nothing, and asks Android nothing', async () => {
    mockIsOn = false
    storage.set(MMKV_KEYS.REMINDERS.ON, true)

    await render(<ScanRemindersScreen />)

    expect(screen.toJSON()).toBeNull()
    expect(fakeReminders.state).not.toHaveBeenCalled()
    expect(fakeReminders.plan).not.toHaveBeenCalled()
  })
})
