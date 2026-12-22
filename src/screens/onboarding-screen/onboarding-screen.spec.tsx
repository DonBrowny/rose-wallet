import type { Category } from '@/db/schema'
import { getAllCategories, saveOnboardingCategories } from '@/services/database/categories-repository'
import { askSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { BackHandler } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { OnboardingScreen } from './onboarding-screen'

const mockRouter = { replace: jest.fn(), dismissTo: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
// 22 December 2026: a month of 31 days.
jest.mock('@/hooks/use-today', () => ({ useToday: () => new Date(2026, 11, 22) }))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

const TEN = [
  'Food & dining',
  'Groceries',
  'Transport',
  'Bills',
  'Shopping',
  'Health',
  'Entertainment',
  'Rent & home',
  'Gifts',
  'Learning',
]

function category(id: number, name: string, isFavorite: boolean): Category {
  return { id, name, parentId: null, isFavorite, icon: null, colorSlot: id }
}

// Android's Back: the listeners from the last added, until one returns true. Resolves to whether one did.
let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

async function pressAndroidBack() {
  let handled = false
  await act(async () => {
    handled = [...backListeners].reverse().some((listener) => listener({ type: 'hardwareBackPress', timeStamp: 0 }))
  })
  return handled
}

function setSmsAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  storage.clearAll()
  setSmsAccess(false)
  jest.mocked(askSmsAccess).mockResolvedValue(false)
  jest.mocked(getAllCategories).mockResolvedValue([])
  jest.mocked(saveOnboardingCategories).mockResolvedValue([])
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
  })
})

afterEach(() => {
  queryClient.clear()
})

async function renderOnboarding() {
  await render(
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <OnboardingScreen />
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

async function press(name: string) {
  await fireEvent.press(button(name))
  await act(async () => {})
}

/** One step up on the slider, as TalkBack's increment does: ₹2,500 more. */
async function raiseBudget() {
  await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
}

async function toBudget() {
  await renderOnboarding()
  await press('Set up in 30 seconds')
  await screen.findByText('Step 1 of 2')
}

async function toCategories() {
  await toBudget()
  await press('Continue')
  await screen.findByTestId('onboarding-category-list')
}

describe('OnboardingScreen', () => {
  describe('privacy', () => {
    it('says Android may ask for SMS access next, while it is not allowed', async () => {
      await renderOnboarding()

      expect(await screen.findByTestId('onboarding-sms-note')).toBeTruthy()
      expect(screen.getByText('No internet permission requested')).toBeTruthy()
    })

    it('says nothing about SMS access once it is allowed', async () => {
      setSmsAccess(true)
      await renderOnboarding()
      await act(async () => {})

      expect(screen.queryByTestId('onboarding-sms-note')).toBeNull()
    })

    it('asks once when the button is tapped twice in a row', async () => {
      await renderOnboarding()

      await act(async () => {
        const start = button('Set up in 30 seconds')
        fireEvent.press(start)
        fireEvent.press(start)
      })

      expect(askSmsAccess).toHaveBeenCalledTimes(1)
    })

    it('asks for SMS access on the way to the budget, and goes on when it is refused', async () => {
      await toBudget()

      expect(askSmsAccess).toHaveBeenCalledTimes(1)
      expect(screen.getByText('What can you spend\nthis month?')).toBeTruthy()
    })
  })

  describe('budget', () => {
    it('offers ₹60,000 when no budget is saved, with what it means a day this month', async () => {
      await toBudget()

      expect(screen.getByTestId('onboarding-budget-input-amount')).toHaveTextContent('60,000')
      expect(screen.getByText('≈ ₹1,935 a day across 31 days')).toBeTruthy()
    })

    it('starts from the saved budget when onboarding is shown again', async () => {
      storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 85000)
      await toBudget()

      expect(screen.getByTestId('onboarding-budget-input-amount')).toHaveTextContent('85,000')
    })

    it('follows the slider', async () => {
      await toBudget()

      await raiseBudget()

      expect(screen.getByTestId('onboarding-budget-input-amount')).toHaveTextContent('62,500')
      expect(screen.getByText('≈ ₹2,016 a day across 31 days')).toBeTruthy()
    })
  })

  describe('categories', () => {
    it('offers a new user the design’s ten, the first four chosen', async () => {
      await toCategories()

      for (const name of TEN) expect(button(name)).toBeTruthy()
      expect(button('Food & dining').props.accessibilityState).toMatchObject({ selected: true })
      expect(button('Shopping').props.accessibilityState).toMatchObject({ selected: false, disabled: true })
      expect(screen.getByTestId('onboarding-count')).toHaveTextContent('4 of 4 selected')
      expect(screen.getByTestId('onboarding-full-note')).toBeTruthy()
    })

    it('takes four at most: one cleared lets another in', async () => {
      await toCategories()

      await press('Bills')
      expect(screen.queryByTestId('onboarding-full-note')).toBeNull()
      expect(button('Shopping').props.accessibilityState).toMatchObject({ disabled: false })
      await press('Shopping')

      expect(button('Shopping').props.accessibilityState).toMatchObject({ selected: true })
      expect(button('Bills').props.accessibilityState).toMatchObject({ selected: false, disabled: true })
    })

    it('offers an existing user their own categories, with those on the strip chosen', async () => {
      jest
        .mocked(getAllCategories)
        .mockResolvedValue([category(1, 'Pets', true), category(2, 'Fuel', false), category(3, 'Rent', true)])
      await toCategories()

      expect(screen.queryByText('Food & dining')).toBeNull()
      expect(button('Pets').props.accessibilityState).toMatchObject({ selected: true })
      expect(button('Fuel').props.accessibilityState).toMatchObject({ selected: false })
      expect(screen.getByTestId('onboarding-count')).toHaveTextContent('2 of 4 selected')
    })

    it('shows a problem and tries again when the categories cannot be loaded', async () => {
      jest.mocked(getAllCategories).mockRejectedValueOnce(new Error('disk'))
      await toBudget()
      await press('Continue')

      expect(await screen.findByTestId('onboarding-categories-error')).toBeTruthy()
      expect(button('Start tracking').props.accessibilityState).toMatchObject({ disabled: true })
      await press('Try again')

      expect(await screen.findByTestId('onboarding-category-list')).toBeTruthy()
      expect(button('Start tracking').props.accessibilityState).toMatchObject({ disabled: false })
    })
  })

  describe('Start tracking', () => {
    it('saves the ten, the four chosen, the budget and the flag, then opens Home', async () => {
      await toCategories()

      await press('Start tracking')

      expect(saveOnboardingCategories).toHaveBeenCalledWith(TEN, TEN.slice(0, 4))
      expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBe(60000)
      expect(storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)).toBe(true)
      expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
      // Home shows the getting-started card.
      expect(storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)).toBeFalsy()
    })

    it('saves a name added with "Add your own", chosen at once while there is room', async () => {
      await toCategories()
      await press('Bills')

      await press('Add your own category')
      await fireEvent.changeText(screen.getByTestId('onboarding-new-category-input'), 'Pets')
      await press('Create category')
      expect(button('Pets').props.accessibilityState).toMatchObject({ selected: true })
      await press('Start tracking')

      expect(saveOnboardingCategories).toHaveBeenCalledWith(
        [...TEN, 'Pets'],
        ['Food & dining', 'Groceries', 'Transport', 'Pets']
      )
    })

    it('offers a name added while four are chosen, without choosing it', async () => {
      await toCategories()

      await press('Add your own category')
      await fireEvent.changeText(screen.getByTestId('onboarding-new-category-input'), 'Pets')
      await press('Create category')
      await press('Start tracking')

      expect(button('Pets').props.accessibilityState).toMatchObject({ selected: false })
      expect(saveOnboardingCategories).toHaveBeenCalledWith([...TEN, 'Pets'], TEN.slice(0, 4))
    })

    it('can save no categories at all', async () => {
      await toCategories()
      for (const name of TEN.slice(0, 4)) await press(name)

      await press('Start tracking')

      expect(saveOnboardingCategories).toHaveBeenCalledWith(TEN, [])
    })

    it('saves no budget after Skip for now', async () => {
      await toBudget()
      await press('Skip for now')
      await screen.findByTestId('onboarding-category-list')

      await press('Start tracking')

      expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBeUndefined()
      expect(storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)).toBe(true)
    })

    it('keeps the saved budget after Skip for now, and lands on Home when shown again', async () => {
      storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 85000)
      storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, true)
      jest.mocked(getAllCategories).mockResolvedValue([category(1, 'Pets', true)])
      await toBudget()
      await raiseBudget()
      await press('Skip for now')
      await screen.findByTestId('onboarding-category-list')

      await press('Start tracking')

      expect(saveOnboardingCategories).toHaveBeenCalledWith(['Pets'], ['Pets'])
      expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBe(85000)
      expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
    })

    it('saves nothing before Start tracking', async () => {
      await toBudget()
      await raiseBudget()
      await press('Continue')
      await screen.findByTestId('onboarding-category-list')
      await press('Back')
      await press('Back')

      expect(saveOnboardingCategories).not.toHaveBeenCalled()
      expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBeUndefined()
      expect(storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)).toBeUndefined()
    })

    it('stays, says so, and is not done when the save fails', async () => {
      jest.mocked(saveOnboardingCategories).mockRejectedValue(new Error('disk full'))
      await toCategories()

      await press('Start tracking')

      await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'warning' })))
      expect(storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)).toBeUndefined()
      expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBeUndefined()
      expect(mockRouter.replace).not.toHaveBeenCalled()
      expect(button('Start tracking')).toBeTruthy()
    })

    it('turns off while saving, so a second tap saves nothing twice', async () => {
      jest.mocked(saveOnboardingCategories).mockReturnValue(new Promise(() => {}))
      await toCategories()

      await fireEvent.press(button('Start tracking'))
      await waitFor(() => expect(button('Start tracking').props.accessibilityState).toMatchObject({ disabled: true }))
      await fireEvent.press(button('Start tracking'))

      expect(saveOnboardingCategories).toHaveBeenCalledTimes(1)
    })
  })

  describe('Back', () => {
    it('goes to the step before, on screen', async () => {
      await toCategories()

      await press('Back')
      expect(screen.getByText('Step 1 of 2')).toBeTruthy()
      await press('Back')
      expect(button('Set up in 30 seconds')).toBeTruthy()
    })

    it('goes to the step before on Android Back too, and leaves from the first page', async () => {
      await toCategories()

      expect(await pressAndroidBack()).toBe(true)
      expect(screen.getByText('Step 1 of 2')).toBeTruthy()
      expect(await pressAndroidBack()).toBe(true)
      expect(button('Set up in 30 seconds')).toBeTruthy()
      expect(await pressAndroidBack()).toBe(false)
    })

    it('keeps the choices made on the way back and forth', async () => {
      await toCategories()
      await press('Bills')
      await press('Back')
      await raiseBudget()
      await press('Continue')

      expect(button('Bills').props.accessibilityState).toMatchObject({ selected: false })
      await press('Back')
      expect(screen.getByTestId('onboarding-budget-input-amount')).toHaveTextContent('62,500')
    })
  })
})
