import { getDrizzleDb } from '@/services/database/db'
import { useReminderStart } from '@/hooks/use-reminder-start'
import { runMigrations } from '@/services/migrations'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { openDatabaseSync } from 'expo-sqlite'
import { StrictMode, type ComponentType } from 'react'
import { Text } from 'react-native'

function mockApp() {
  return <Text>The app</Text>
}

// What the root layout shows while it makes the database ready, and when that fails. Not in src/app: every file there is
// a route.
jest.mock('expo-router', () => {
  const Stack = Object.assign(mockApp, { Screen: () => null })
  return { ...jest.requireActual('expo-router'), Stack }
})
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(),
  SQLiteProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('expo-drizzle-studio-plugin', () => ({ useDrizzleStudio: () => {} }))
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: jest.fn() }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/migrations', () => ({ appMigrations: [], runMigrations: jest.fn() }))
jest.mock('@/screens/home-screen/home-screen', () => ({ HomeScreen: () => null }))
jest.mock('@/hooks/use-reminder-start', () => ({ useReminderStart: jest.fn() }))

const CANNOT_OPEN = new Error('Could not open database rose_wallet.')

// Loaded in each test, as the router loads it: an error there is one nothing can show.
const root = (): ComponentType => jest.requireActual('@/app/_layout').default

function renderRoot() {
  const Root = root()
  return render(<Root />)
}

beforeEach(() => {
  jest
    .mocked(getDrizzleDb)
    .mockReset()
    .mockReturnValue({} as never)
  jest.mocked(useMigrations).mockReset().mockReturnValue({ success: true })
  jest.mocked(runMigrations).mockReset().mockResolvedValue({ success: true })
})

/** The error panel with this reason, and not the line that says the app is still being set up. */
async function expectError(reason: string) {
  expect(await screen.findByRole('header', { name: 'Something went wrong' })).toBeTruthy()
  expect(screen.getByText(reason)).toBeTruthy()
  expect(screen.queryByText('Setting up app…')).toBeNull()
  expect(screen.queryByText('The app')).toBeNull()
}

describe('the root layout', () => {
  it('plans scan reminders and hears a tap on one only once the app is ready (#294)', async () => {
    jest.mocked(useReminderStart).mockClear()
    await renderRoot()

    expect(await screen.findByText('The app')).toBeTruthy()
    expect(useReminderStart).toHaveBeenCalled()
  })

  it('does not plan them while the database cannot be opened', async () => {
    jest.mocked(useReminderStart).mockClear()
    jest.mocked(getDrizzleDb).mockImplementation(() => {
      throw CANNOT_OPEN
    })
    await renderRoot()

    await expectError('Database error: Could not open database rose_wallet.')
    expect(useReminderStart).not.toHaveBeenCalled()
  })

  it('says so when the database cannot be opened', async () => {
    jest.mocked(getDrizzleDb).mockImplementation(() => {
      throw CANNOT_OPEN
    })
    await renderRoot()

    await expectError('Database error: Could not open database rose_wallet.')
    expect(runMigrations).not.toHaveBeenCalled()
  })

  it('says so when a migration of the database fails, with SQLite’s reason and not the query', async () => {
    const error = new Error("Failed to run the query 'ALTER TABLE …'", { cause: new Error('Error code 13: disk full') })
    jest.mocked(useMigrations).mockReturnValue({ success: false, error })
    await renderRoot()

    await expectError('Migration error: Error code 13: disk full')
    expect(runMigrations).not.toHaveBeenCalled()
  })

  it('says so when an app migration fails', async () => {
    jest.mocked(runMigrations).mockResolvedValue({ success: false, error: 'category-look: disk full' })
    await renderRoot()

    await expectError('App migration error: category-look: disk full')
  })

  it('says so when the app migrations reject', async () => {
    jest.mocked(runMigrations).mockRejectedValue(new Error('disk full'))
    await renderRoot()

    await expectError('App migration error: disk full')
  })

  it.each([
    [
      'opening the database',
      () =>
        jest.mocked(getDrizzleDb).mockImplementationOnce(() => {
          throw CANNOT_OPEN
        }),
    ],
    ['an app migration', () => jest.mocked(runMigrations).mockResolvedValueOnce({ success: false, error: 'a: full' })],
  ])('starts over with "Try again" after %s failed', async (_, failOnce) => {
    failOnce()
    await renderRoot()
    await screen.findByText('Something went wrong')

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('The app')).toBeTruthy()
    expect(screen.queryByText('Something went wrong')).toBeNull()
  })

  it('runs the app migrations once, also in strict mode', async () => {
    const Root = root()
    await render(
      <StrictMode>
        <Root />
      </StrictMode>
    )

    expect(await screen.findByText('The app')).toBeTruthy()
    expect(runMigrations).toHaveBeenCalledTimes(1)
  })

  it('is the first to open the database: Home’s route file does not when it loads', () => {
    jest.requireActual('@/app/index')

    expect(openDatabaseSync).not.toHaveBeenCalled()
  })
})
