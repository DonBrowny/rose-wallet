import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { forgetLastPlan } from '@/services/reminders/plan-scan-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { useReminderStart } from './use-reminder-start'

const mockRouter = { navigate: jest.fn() }
let mockNavigationKey: string | undefined
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useRootNavigationState: () => (mockNavigationKey ? { key: mockNavigationKey } : undefined),
}))
const mockScan = jest.fn(async () => {})
jest.mock('./use-scan-messages', () => ({ useScanMessages: () => mockScan }))
jest.mock('@/utils/reminder/scan-reminders-on', () => ({ SCAN_REMINDERS_ON: true }))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/reminders/rose-reminders')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

let changeAppState: (state: AppStateStatus) => void
const settle = () => act(async () => new Promise((resolve) => setImmediate(resolve)))

beforeEach(() => {
  jest.clearAllMocks()
  forgetLastPlan()
  storage.clearAll()
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
  mockNavigationKey = 'root'
  storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
  storage.set(MMKV_KEYS.REMINDERS.ON, true)
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now())
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeAppState = listener
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>
  })
})

afterEach(() => jest.restoreAllMocks())

it('plans the reminders at start', async () => {
  await renderHook(() => useReminderStart())

  await waitFor(() => expect(fakePhone.planned).toHaveLength(1))
  expect(mockScan).not.toHaveBeenCalled()
})

it('plans them again each time Rose comes to the front, with what changed meanwhile', async () => {
  await renderHook(() => useReminderStart())
  await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))

  storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
  await act(async () => changeAppState('active'))

  await waitFor(() => expect(fakePhone.planned).toHaveLength(14))
})

it('does nothing when Rose goes to the back', async () => {
  await renderHook(() => useReminderStart())
  await settle()
  await act(async () => changeAppState('background'))
  await settle()

  expect(fakeReminders.openedByReminder).toHaveBeenCalledTimes(1)
})

it('waits until the screens can be opened, at a cold start', async () => {
  mockNavigationKey = undefined
  fakePhone.openedByReminder = true
  const { rerender } = await renderHook(() => useReminderStart())
  await settle()
  expect(fakeReminders.openedByReminder).not.toHaveBeenCalled()

  mockNavigationKey = 'root'
  await rerender({})

  await waitFor(() => expect(mockScan).toHaveBeenCalledTimes(1))
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(shared)/add-expense')
})

it('scans and opens the review when Rose’s own reminder opened it, once', async () => {
  fakePhone.openedByReminder = true
  await renderHook(() => useReminderStart())

  await waitFor(() => expect(mockScan).toHaveBeenCalledTimes(1))
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(shared)/add-expense')

  await act(async () => changeAppState('active'))
  await settle()
  expect(mockScan).toHaveBeenCalledTimes(1)
})

it('scans when the reminder is tapped while Rose runs', async () => {
  await renderHook(() => useReminderStart())
  await settle()
  expect(mockScan).not.toHaveBeenCalled()

  fakePhone.openedByReminder = true
  await act(async () => changeAppState('active'))

  await waitFor(() => expect(mockScan).toHaveBeenCalledTimes(1))
})

it('scans nothing when something else opened Rose: a link, another app or the icon', async () => {
  await renderHook(() => useReminderStart())
  await act(async () => changeAppState('active'))
  await settle()

  expect(fakeReminders.openedByReminder).toHaveBeenCalledTimes(2)
  expect(mockScan).not.toHaveBeenCalled()
  expect(mockRouter.navigate).not.toHaveBeenCalled()
})

it('scans nothing before onboarding is done', async () => {
  storage.remove(MMKV_KEYS.APP.ONBOARDING_COMPLETED)
  fakePhone.openedByReminder = true
  await renderHook(() => useReminderStart())
  await settle()

  expect(mockScan).not.toHaveBeenCalled()
})

it('goes on when the module can’t say', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  fakeReminders.openedByReminder.mockRejectedValueOnce(new Error('No module'))
  await renderHook(() => useReminderStart())
  await settle()

  expect(mockScan).not.toHaveBeenCalled()
  expect(console.warn).toHaveBeenCalledWith('Whether a reminder opened Rose is not known', expect.any(Error))
})
