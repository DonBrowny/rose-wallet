import { applySettingWrites } from '@/dev/seed-settings'
import { takeWaitingPhoto } from '@/services/receipts/take-photo'
import { chosenTheme } from '@/theme/saved-theme'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { router } from 'expo-router'
import { act, getMockContext, renderRouter, screen, testRouter, within } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'

// The real route files and layouts in src/app, with each screen replaced by its name. This spec is not in src/app
// because every file there is a route. The root layout's database
// work is stubbed: it is not what these tests are about.
function mockScreen(name: string) {
  return function MockScreen() {
    return <Text>{name}</Text>
  }
}

// Reads SMS access and Android's reminders, which need native modules: use-reminder-start.spec.ts has it.
jest.mock('@/hooks/use-reminder-start', () => ({ useReminderStart: () => {} }))
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: () => ({ success: true }) }))
jest.mock('@/services/migrations', () => ({
  appMigrations: [],
  runMigrations: () => Promise.resolve({ success: true }),
}))
jest.mock('expo-sqlite', () => ({
  SQLiteProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('expo-drizzle-studio-plugin', () => ({ useDrizzleStudio: () => {} }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => ({}), getSQLite: () => ({}) }))
jest.mock('@/utils/mmkv/storage', () => ({ storage: { getBoolean: jest.fn(), set: jest.fn() } }))
jest.mock('@/theme/saved-theme', () => ({ chosenTheme: jest.fn(() => 'light') }))
jest.mock('@/dev/seed-settings', () => ({
  seedSettingsLogLine: () => '[seed-settings] applied',
  seedSettingsWrites: () => [],
  applySettingWrites: jest.fn(),
}))
jest.mock('@/dev/read-image-screen', () => ({ ReadImageScreen: mockScreen('Read image') }))
jest.mock('@/gallery/gallery', () => ({ Gallery: mockScreen('Gallery') }))
jest.mock('@/screens/home-screen/home-screen', () => ({ HomeScreen: mockScreen('Home') }))
jest.mock('@/screens/onboarding-screen/onboarding-screen', () => ({ OnboardingScreen: mockScreen('Onboarding') }))
jest.mock('@/screens/settings-screen/settings-screen', () => ({ SettingsScreen: mockScreen('Settings') }))
jest.mock('@/screens/merchants-screen/merchants-screen', () => ({ MerchantsScreen: mockScreen('Merchants') }))
jest.mock('@/screens/scan-reminders-screen/scan-reminders-screen', () => ({
  ScanRemindersScreen: mockScreen('Scan reminders'),
}))
jest.mock('@/screens/merchant-screen/merchant-screen', () => ({ MerchantScreen: mockScreen('Merchant') }))
jest.mock('@/screens/merchant-combine-screen/merchant-combine-screen', () => ({
  MerchantCombineScreen: mockScreen('Combine'),
}))
// The real one: Settings is under it, also when a link opens it.
jest.mock('@/hooks/use-receipts-list', () => ({ useReceiptsList: () => ({ data: [] }) }))
jest.mock('@/screens/about-screen/about-screen', () => ({ AboutScreen: mockScreen('About') }))
jest.mock('@/screens/history-screen/history-screen', () => ({ HistoryScreen: mockScreen('History') }))
jest.mock('@/screens/categories-screen/categories-screen', () => ({ CategoriesScreen: mockScreen('Categories') }))
jest.mock('@/screens/all-expenses-screen/all-expenses-screen', () => ({ AllExpensesScreen: mockScreen('Expenses') }))
jest.mock('@/screens/expense-detail-screen/expense-detail-screen', () => ({
  ExpenseDetailScreen: mockScreen('Expense detail'),
}))
jest.mock('@/screens/expense-edit-screen/expense-edit-screen', () => ({
  ExpenseEditScreen: mockScreen('Expense edit'),
}))
jest.mock('@/screens/expense-screenshot-screen/expense-screenshot-screen', () => ({
  ExpenseScreenshotScreen: mockScreen('Expense screenshot'),
}))
jest.mock('@/screens/receipt-screen/receipt-screen', () => ({ ReceiptScreen: mockScreen('Receipt') }))
jest.mock('@/services/receipts/take-photo', () => ({ takeWaitingPhoto: jest.fn(async () => null) }))
jest.mock('@/screens/sms-review-screen/sms-review-screen', () => ({ SmsReviewScreen: mockScreen('SMS review') }))
jest.mock('@/screens/skipped-spends-screen/skipped-spends-screen', () => ({
  SkippedSpendsScreen: mockScreen('Skipped spends'),
}))
jest.mock('@/screens/manual-entry-screen/manual-entry-screen', () => ({
  ManualEntryScreen: mockScreen('Manual entry'),
}))
jest.mock('@/screens/home-strip-screen/home-strip-screen', () => ({ HomeStripScreen: mockScreen('Home strip') }))
jest.mock('@/screens/message-formats-screen/message-formats-screen', () => ({
  MessageFormatsScreen: mockScreen('Message formats'),
}))
jest.mock('@/screens/format-derived-screen/format-derived-screen', () => ({
  FormatDerivedScreen: mockScreen('Message format'),
}))
jest.mock('@/screens/format-tagging-screen/format-tagging-screen', () => ({
  FormatTaggingScreen: mockScreen('Format tagging'),
}))
jest.mock('@/screens/import-statement-screen/import-statement-screen', () => ({
  ImportStatementScreen: mockScreen('Import statement body'),
}))
jest.mock('@/screens/statement-imports-screen/statement-imports-screen', () => ({
  StatementImportsScreen: mockScreen('Past imports body'),
}))
jest.mock('@/screens/statement-templates-screen/statement-templates-screen', () => ({
  StatementTemplatesScreen: mockScreen('Statement templates body'),
}))

const APP_DIR = 'src/app'

function setFirstRun({ onboarded = true } = {}) {
  jest.mocked(storage.getBoolean).mockImplementation((key) => key === MMKV_KEYS.APP.ONBOARDING_COMPLETED && onboarded)
}

async function open(url: string) {
  return renderRouter(APP_DIR, { initialUrl: url })
}

beforeEach(() => {
  setFirstRun()
  jest.mocked(chosenTheme).mockReturnValue('light')
})

describe('routes', () => {
  it('has no tab bar group', () => {
    const files = getMockContext(APP_DIR).keys()

    expect(files.some((file) => file.includes('(tabs)'))).toBe(false)
  })

  it('opens Home first, with nothing under it', async () => {
    const app = await open('/')

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
    expect(testRouter.canGoBack()).toBe(false)
  })

  it('takes in a photo that waits since Android ended Rose, once each time the main window starts', async () => {
    jest.mocked(takeWaitingPhoto).mockClear()
    await open('/settings')
    await screen.findByText('Settings')

    expect(takeWaitingPhoto).toHaveBeenCalledTimes(1)
  })

  it('draws the screens inside ThemeRoot, which gives the theme to what is around them', async () => {
    await open('/')
    await screen.findByText('Home')

    expect(within(screen.getByTestId(/^app-theme:/)).getByText('Home')).toBeOnTheScreen()
  })

  it('sends a first run to onboarding, and from there to a Home with nothing under it', async () => {
    setFirstRun({ onboarded: false })
    const app = await open('/')
    expect(await screen.findByText('Onboarding')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/onboarding')

    // What onboarding does at its end.
    setFirstRun()
    await act(() => router.dismissTo('/'))

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
    expect(testRouter.canGoBack()).toBe(false)
  })

  it('has no getting-started screen: it is a card on Home', () => {
    const files = getMockContext(APP_DIR).keys()

    expect(files.some((file) => file.includes('getting-started'))).toBe(false)
  })

  it.each(['/settings', '/patterns'])('goes from %s back to the one Home, as the tour does', async (path) => {
    const app = await open('/')
    await screen.findByText('Home')
    await testRouter.push(path)

    await act(() => router.dismissTo('/'))

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
    expect(testRouter.canGoBack()).toBe(false)
  })

  // `rosewallet://<path>` opens the same routes.
  it.each([
    ['/settings', 'Settings'],
    ['/settings/about', 'About'],
    ['/settings/merchants', 'Merchants'],
    ['/settings/reminders', 'Scan reminders'],
    ['/settings/merchant/3', 'Merchant'],
    ['/settings/merchant/3/combine', 'Combine'],
    ['/history', 'History'],
    ['/categories', 'Categories'],
    ['/expenses', 'Expenses'],
    ['/expense/7', 'Expense detail'],
    ['/expense/7/edit', 'Expense edit'],
    ['/expense/7/screenshot', 'Expense screenshot'],
    ['/expense/7/receipt/2', 'Receipt'],
    ['/add-expense', 'SMS review'],
    ['/skipped-spends', 'Skipped spends'],
    ['/manual-entry', 'Manual entry'],
    ['/home-strip', 'Home strip'],
    ['/patterns', 'Message formats'],
    ['/message-format/3', 'Message format'],
    ['/pattern-review', 'Format tagging'],
    ['/import-statement', 'Import statement body'],
    ['/statement-imports', 'Past imports body'],
    ['/statement-templates', 'Statement templates body'],
    ['/gallery', 'Gallery'],
  ])('opens %s from a link, with Home under it', async (path, name) => {
    const app = await open(path)

    expect(await screen.findByText(name)).toBeOnTheScreen()
    expect(app.getPathname()).toBe(path)
    await act(() => router.back())
    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
  })

  describe('the list of receipts', () => {
    const onList = () => screen.findByText('No receipts yet')
    async function goBack(to: string, name: string, app: { getPathname: () => string }) {
      await act(() => router.back())
      expect(await screen.findByText(name)).toBeOnTheScreen()
      expect(app.getPathname()).toBe(to)
    }

    it('is opened by a link, and Back leads to Settings and then Home', async () => {
      const app = await open('/settings/receipts')
      expect(await onList()).toBeOnTheScreen()
      expect(app.getPathname()).toBe('/settings/receipts')

      await goBack('/settings', 'Settings', app)
      await goBack('/', 'Home', app)
      expect(testRouter.canGoBack()).toBe(false)
    })

    it.each(['/', '/history', '/settings/about'])('does so too when Rose is open at %s', async (path) => {
      const app = await open(path)
      await testRouter.push('/settings/receipts')
      expect(await onList()).toBeOnTheScreen()

      await goBack('/settings', 'Settings', app)
      await act(() => router.back())
      expect(app.getPathname()).toBe(path)
    })

    it('has one Settings under it when it is opened from there', async () => {
      const app = await open('/')
      await screen.findByText('Home')
      await testRouter.push('/settings')
      await testRouter.push('/settings/receipts')
      expect(await onList()).toBeOnTheScreen()

      await goBack('/settings', 'Settings', app)
      await goBack('/', 'Home', app)
      expect(testRouter.canGoBack()).toBe(false)
    })
  })

  it('reads the first-run setting again when Home under a linked screen is focused', async () => {
    setFirstRun({ onboarded: false })
    const app = await open('/settings')
    await screen.findByText('Settings')

    setFirstRun()
    await act(() => router.back())

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
  })

  it('draws the app in the theme the seed settings link has saved', async () => {
    // For every reader: ThemeRoot reads it too, for the splash screen.
    jest.mocked(chosenTheme).mockReturnValue('dark')
    const setTheme = jest.spyOn(UnistylesRuntime, 'setTheme')

    await open('/dev/seed-settings?theme=dark')

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(setTheme).toHaveBeenCalledWith('dark')
  })

  it('goes back to the one Home after the seed settings link has saved them', async () => {
    setFirstRun({ onboarded: false })
    jest.mocked(applySettingWrites).mockImplementation(() => setFirstRun())

    const app = await open('/dev/seed-settings?onboarding=1&gettingStarted=1')

    expect(await screen.findByText('Home')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/')
    expect(testRouter.canGoBack()).toBe(false)
  })

  it('opens the dev screen that reads an image', async () => {
    await open('/dev/read-image?run=run-1')

    expect(await screen.findByText('Read image')).toBeOnTheScreen()
  })

  it('opens History for the old Analytics tab', async () => {
    const app = await open('/analytics')

    expect(await screen.findByText('History')).toBeOnTheScreen()
    expect(app.getPathname()).toBe('/history')
  })

  it('comes back to Settings from onboarding opened again from Settings', async () => {
    await open('/')
    await screen.findByText('Home')
    await testRouter.push('/settings')

    await testRouter.push('/onboarding')
    expect(await screen.findByText('Onboarding')).toBeOnTheScreen()
    await testRouter.back('/settings')
    await testRouter.back('/')
    expect(await screen.findByText('Home')).toBeOnTheScreen()
  })

  it('opens Settings from Home, About from Settings, and goes back the same way', async () => {
    await open('/')
    await screen.findByText('Home')

    await testRouter.push('/settings')
    await testRouter.push('/settings/about')
    expect(await screen.findByText('About')).toBeOnTheScreen()
    await testRouter.back('/settings')
    await testRouter.back('/')
    expect(testRouter.canGoBack()).toBe(false)
  })
})
