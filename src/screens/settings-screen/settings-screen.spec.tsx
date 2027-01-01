import { mockActiveTheme } from '@/test-utils/active-theme'
import type { Category, StatementImport } from '@/db/schema'
import { getFavoriteCategories } from '@/services/database/categories-repository'
import { fetchMessageFormats } from '@/services/database/message-formats-repository'
import { getStatementImports } from '@/services/database/statement-imports-repository'
import { fetchExpensesByMonth, fetchExpensesWithReceipts } from '@/services/database/transactions-repository'
import { fakePhone, fakeReminders, resetFakeReminders } from '@/services/reminders/__mocks__/rose-reminders'
import { nativeReminders } from '@/services/reminders/rose-reminders'
import { resetApp } from '@/services/reset-app-service'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import type { ExpenseWithReceipts } from '@/types/receipt'
import type { MessageFormat } from '@/types/message-format'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { forgetLastPlan } from '@/services/reminders/plan-scan-reminders'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { reloadAppAsync } from 'expo'
import { Appearance, AppState, Linking, type AppStateStatus } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { UnistylesRuntime } from 'react-native-unistyles'
import { SettingsScreen } from './settings-screen'

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('expo', () => ({ ...jest.requireActual('expo'), reloadAppAsync: jest.fn() }))
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.3.0' } }))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/database/statement-imports-repository')
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/reset-app-service')
jest.mock('@/services/reminders/rose-reminders')
let mockRemindersOn = false
jest.mock('@/utils/reminder/scan-reminders-on', () => ({
  get SCAN_REMINDERS_ON() {
    return mockRemindersOn
  },
}))
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

function category(id: number): Category {
  return { id, name: `Category ${id}`, parentId: null, isFavorite: true, icon: null, colorSlot: id }
}

function format(id: number, status: MessageFormat['status']): MessageFormat {
  return { id, status, template: '', messages: 0 }
}

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  forgetLastPlan()
  storage.clearAll()
  mockRemindersOn = false
  resetFakeReminders()
  jest.mocked(nativeReminders).mockImplementation(() => fakeReminders)
  storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 60000)
  setSmsAccess(true)
  jest.mocked(getFavoriteCategories).mockResolvedValue([category(1), category(2), category(3), category(4)])
  jest
    .mocked(fetchMessageFormats)
    .mockResolvedValue([format(1, 'needs-review'), format(2, 'approved'), format(3, 'needs-review')])
  jest.mocked(getStatementImports).mockResolvedValue([{ id: 1 }, { id: 2 }] as StatementImport[])
  jest.mocked(fetchExpensesByMonth).mockResolvedValue([])
  setReceipts(3, 1)
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
})

/** Each number is an expense with that many receipts. */
function setReceipts(...counts: number[]) {
  jest
    .mocked(fetchExpensesWithReceipts)
    .mockResolvedValue(counts.map((receiptCount, id) => ({ id, receiptCount }) as ExpenseWithReceipts))
}

function setSmsAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

async function renderSettings() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SettingsScreen />
    </QueryClientProvider>,
    { wrapper: GestureHandlerRootView }
  )
  await act(async () => {})
}

const marked = () =>
  screen
    .getAllByRole('radio')
    .filter(({ props }) => props.accessibilityState.checked)
    .map(({ props }) => props.accessibilityLabel)

describe('SettingsScreen', () => {
  it('shows the saved budget, the counts, SMS access and the version', async () => {
    await renderSettings()

    expect(screen.getByLabelText('Monthly budget, ₹60,000 · resets on the 1st')).toBeTruthy()
    expect(screen.getByLabelText('Categories, 4 on your home strip · add your own')).toBeTruthy()
    expect(screen.getByLabelText('Receipts, 4 · kept with their expenses')).toBeTruthy()
    expect(screen.getByLabelText('Message formats, How each bank’s SMS is read, 2 to review')).toBeTruthy()
    expect(screen.getByLabelText('SMS access, On · tap to manage in Android settings, On')).toBeTruthy()
    expect(screen.getByLabelText('Past imports, 2 files · undo any of them')).toBeTruthy()
    expect(screen.getByLabelText('About Rose Wallet, Version 1.3.0')).toBeTruthy()
  })

  it.each([
    ['settings-categories', '/(shared)/settings/categories'],
    ['settings-receipts', '/(shared)/settings/receipts'],
    ['settings-formats', '/(shared)/patterns'],
    ['settings-import', '/(shared)/import-statement'],
    ['settings-templates', '/(shared)/statement-templates'],
    ['settings-past-imports', '/(shared)/statement-imports'],
    ['settings-about', '/(shared)/settings/about'],
  ])('%s opens %s', async (testID, href) => {
    await renderSettings()

    await fireEvent.press(screen.getByTestId(testID))

    expect(mockRouter.push).toHaveBeenCalledWith(href)
  })

  it.each([
    ['Receipts, None yet · add one from an expense', []],
    ['Receipts, 1 · kept with its expense', [1]],
  ])('says how many receipts are kept: %s', async (label, counts) => {
    setReceipts(...counts)
    await renderSettings()
    expect(screen.getByLabelText(label)).toBeTruthy()
  })

  it('has no second line under Receipts until they are counted, nor when that fails', async () => {
    jest.mocked(fetchExpensesWithReceipts).mockReturnValue(new Promise(() => {}))
    await renderSettings()
    expect(screen.getByLabelText('Receipts')).toBeTruthy()

    jest.mocked(fetchExpensesWithReceipts).mockRejectedValue(new Error('disk'))
    queryClient.clear()
    await screen.unmount()
    await renderSettings()
    expect(screen.getByLabelText('Receipts')).toBeTruthy()
  })

  it('marks System while no theme is chosen, whichever one the phone gives, and saves none', async () => {
    storage.remove(MMKV_KEYS.APP.THEME)
    const theme = mockActiveTheme('dark', { followsPhone: true })
    await renderSettings()
    expect(marked()).toEqual(['System, follows your phone'])

    await theme.change('light')
    expect(marked()).toEqual(['System, follows your phone'])
    expect(storage.contains(MMKV_KEYS.APP.THEME)).toBe(false)
  })

  it('goes back to following the phone with System', async () => {
    storage.set(MMKV_KEYS.APP.THEME, 'dark')
    const setAdaptiveThemes = jest.spyOn(UnistylesRuntime, 'setAdaptiveThemes')
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-theme-system'))

    expect(storage.contains(MMKV_KEYS.APP.THEME)).toBe(false)
    expect(setAdaptiveThemes).toHaveBeenLastCalledWith(true)
    // First, or Unistyles would read the mode that Dark forced as the phone's.
    expect(setColorScheme.mock.calls[0]).toEqual(['unspecified'])
    expect(setColorScheme.mock.invocationCallOrder[0]).toBeLessThan(setAdaptiveThemes.mock.invocationCallOrder[0])
    expect(marked()).toEqual(['System, follows your phone'])
  })

  it('marks the chosen theme', async () => {
    storage.set(MMKV_KEYS.APP.THEME, 'extraDark')
    await renderSettings()
    expect(screen.getByRole('radio', { name: 'Extra dark' }).props.accessibilityState).toEqual({ checked: true })

    await act(async () => storage.set(MMKV_KEYS.APP.THEME, 'dark'))
    expect(screen.getByRole('radio', { name: 'Dark' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('saves the theme that is tapped, and repaints the app in it', async () => {
    storage.remove(MMKV_KEYS.APP.THEME)
    const setTheme = jest.spyOn(UnistylesRuntime, 'setTheme')
    const setAdaptiveThemes = jest.spyOn(UnistylesRuntime, 'setAdaptiveThemes')
    await renderSettings()

    await fireEvent.press(screen.getByRole('radio', { name: 'Extra dark' }))

    expect(storage.getString(MMKV_KEYS.APP.THEME)).toBe('extraDark')
    expect(setAdaptiveThemes).toHaveBeenCalledWith(false)
    expect(setTheme).toHaveBeenCalledWith('extraDark')
    expect(screen.getByRole('radio', { name: 'Extra dark' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: 'Light' }).props.accessibilityState).toEqual({ checked: false })
  })

  it('goes back', async () => {
    await renderSettings()

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('opens the edit-budget sheet, and shows the new budget once saved', async () => {
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-budget'))
    expect(screen.getByTestId('edit-budget-sheet')).toBeTruthy()
    await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    await fireEvent.press(screen.getByText('Save budget'))

    expect(screen.getByLabelText('Monthly budget, ₹62,500 · resets on the 1st')).toBeTruthy()
  })

  it('opens the Android settings when SMS access is on', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-sms'))

    expect(openSettings).toHaveBeenCalledTimes(1)
    expect(allowSmsAccess).not.toHaveBeenCalled()
  })

  it('asks for SMS access when it is off, and shows it on once allowed', async () => {
    setSmsAccess(false)
    jest.mocked(allowSmsAccess).mockResolvedValue(true)
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    await renderSettings()
    expect(
      screen.getByLabelText('SMS access, Off · tap to allow. Typed expenses and imports still work, Off')
    ).toBeTruthy()

    await fireEvent.press(screen.getByTestId('settings-sms'))

    // allowSmsAccess shows the prompt, or the app's settings after "Don't ask again" (allow-sms-access.spec.ts).
    expect(allowSmsAccess).toHaveBeenCalledTimes(1)
    expect(openSettings).not.toHaveBeenCalled()
    expect(screen.getByLabelText('SMS access, On · tap to manage in Android settings, On')).toBeTruthy()
  })

  it('shows onboarding again', async () => {
    storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-onboarding'))

    expect(storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)).toBe(true)
    expect(mockRouter.push).toHaveBeenCalledWith('/onboarding')
  })

  it('brings the getting-started card back and goes to it on Home', async () => {
    storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, true)
    const before = Date.now()
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-tour'))

    expect(storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)).toBe(false)
    // Its tasks count from now on.
    expect(Number(storage.getString(MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT))).toBeGreaterThanOrEqual(before)
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
  })

  it('does nothing when the reset is cancelled', async () => {
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-reset'))
    expect(screen.getByText('Reset app?')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByText('Reset app?')).toBeNull()
    expect(resetApp).not.toHaveBeenCalled()
    expect(reloadAppAsync).not.toHaveBeenCalled()
  })

  it('wipes the data and starts the app again, on onboarding', async () => {
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-reset'))
    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))

    expect(resetApp).toHaveBeenCalledTimes(1)
    expect(reloadAppAsync).toHaveBeenCalledTimes(1)
  })

  it('takes out every planned reminder, and the one in the shade, when it resets', async () => {
    fakePhone.planned = [{ at: 1, title: 'Last scan', text: 'Tap to scan your bank SMS.' }]
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-reset'))
    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))

    expect(fakeReminders.clear).toHaveBeenCalled()
    expect(fakePhone.planned).toEqual([])
    expect(reloadAppAsync).toHaveBeenCalledTimes(1)
  })

  it('starts again all the same when the reminders can’t be cleared', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    fakeReminders.clear.mockRejectedValueOnce(new Error('No module'))
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-reset'))
    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))

    expect(reloadAppAsync).toHaveBeenCalledTimes(1)
  })

  it('starts again after two seconds when clearing the reminders never ends', async () => {
    const clear = fakeReminders.clear.getMockImplementation()
    await renderSettings()
    await fireEvent.press(screen.getByTestId('settings-reset'))
    fakeReminders.clear.mockImplementation(() => new Promise<void>(() => {}))

    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))

    await waitFor(() => expect(reloadAppAsync).toHaveBeenCalledTimes(1), { timeout: 3000 })
    fakeReminders.clear.mockImplementation(clear)
  })

  it('says so when the reset fails, and does not restart', async () => {
    jest.mocked(resetApp).mockImplementation(() => {
      throw new Error('database is locked')
    })
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-reset'))
    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))

    expect(showToast).toHaveBeenCalledWith({ message: 'Couldn’t reset the app. Try again.', tone: 'warning' })
    expect(reloadAppAsync).not.toHaveBeenCalled()
    expect(screen.queryByText('Reset app?')).toBeNull()
  })
})

describe('Scan reminders', () => {
  const NBSP = '\u00A0'
  const row = () => screen.queryByTestId('settings-scan-reminders')
  const rowLabel = () => row()?.props.accessibilityLabel

  beforeEach(() => {
    mockRemindersOn = true
  })

  it('has no row in a build without them', async () => {
    mockRemindersOn = false
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    await renderSettings()

    expect(row()).toBeNull()
    expect(screen.queryByText('Scan reminders')).toBeNull()
    expect(fakeReminders.state).not.toHaveBeenCalled()
  })

  it.each<[string, () => void, string]>([
    ['Off, as it starts', () => {}, 'Scan reminders, A notification when a scan is due, Off'],
    [
      'On, after 3 days',
      () => storage.set(MMKV_KEYS.REMINDERS.ON, true),
      `Scan reminders, After 3 days without a scan, around 9:00${NBSP}PM, On`,
    ],
    [
      'On, every day at the kept time',
      () => {
        storage.set(MMKV_KEYS.REMINDERS.ON, true)
        storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
        storage.set(MMKV_KEYS.REMINDERS.TIME, 7 * 60 + 30)
      },
      `Scan reminders, Every day, around 7:30${NBSP}AM, On`,
    ],
    [
      'Blocked by Android',
      () => {
        storage.set(MMKV_KEYS.REMINDERS.ON, true)
        fakePhone.state = 'blocked'
      },
      'Scan reminders, Android is blocking Rose’s notifications, Blocked',
    ],
    [
      'Off while Android blocks',
      () => {
        fakePhone.state = 'blocked'
      },
      'Scan reminders, A notification when a scan is due, Off',
    ],
    [
      'Waiting for SMS access, when they were on',
      () => {
        storage.set(MMKV_KEYS.REMINDERS.ON, true)
        setSmsAccess(false)
      },
      'Scan reminders, Waiting for SMS access, Paused',
    ],
    [
      'Off without SMS access, when they were off',
      () => setSmsAccess(false),
      'Scan reminders, A notification when a scan is due, Off',
    ],
  ])('says %s', async (_, arrange, label) => {
    arrange()
    await renderSettings()

    await waitFor(() => expect(rowLabel()).toBe(label))
  })

  it('opens Settings › Scan reminders', async () => {
    await renderSettings()

    await fireEvent.press(screen.getByTestId('settings-scan-reminders'))

    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/settings/reminders')
  })

  it('finds notifications turned off in Android’s settings when Settings shows again', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    let appStateListener: ((state: AppStateStatus) => void) | undefined
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      appStateListener = listener
      return { remove: jest.fn() }
    })
    await renderSettings()
    await waitFor(() => expect(rowLabel()).toContain(', On'))

    fakePhone.state = 'blocked'
    await act(async () => appStateListener?.('active'))

    await waitFor(() => expect(rowLabel()).toBe('Scan reminders, Android is blocking Rose’s notifications, Blocked'))
  })

  it('plans them again as chosen when SMS access comes back from its row', async () => {
    storage.set(MMKV_KEYS.REMINDERS.ON, true)
    setSmsAccess(false)
    jest.mocked(allowSmsAccess).mockResolvedValue(true)
    await renderSettings()
    await waitFor(() => expect(rowLabel()).toBe('Scan reminders, Waiting for SMS access, Paused'))
    expect(fakeReminders.plan).not.toHaveBeenCalled()

    setSmsAccess(true)
    await fireEvent.press(screen.getByTestId('settings-sms'))

    await waitFor(() => expect(rowLabel()).toContain('After 3 days without a scan'))
    await waitFor(() => expect(fakeReminders.plan).toHaveBeenCalledTimes(1))
  })
})
