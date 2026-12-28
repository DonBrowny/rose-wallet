import { getDrizzleDb } from '@/services/database/db'
import { runMigrations, type MigrationRunnerResult } from '@/services/migrations'
import { act, render, screen } from '@testing-library/react-native'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { Text } from 'react-native'
import { AppStart } from './app-start'

// What it shows when a step fails, and "Try again", are in src/root-layout.spec.tsx.
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: jest.fn() }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/migrations', () => ({ appMigrations: [], runMigrations: jest.fn() }))

beforeEach(() => {
  jest.mocked(getDrizzleDb).mockReturnValue({} as never)
  jest.mocked(useMigrations).mockReturnValue({ success: true })
  jest.mocked(runMigrations).mockReset()
})

const root = (name: string) => <AppStart>{({ status }) => <Text>{`${name}: ${status}`}</Text>}</AppStart>

it('runs the app migrations once for two roots that start together, and both go on', async () => {
  let finish: (result: MigrationRunnerResult) => void = () => {}
  jest.mocked(runMigrations).mockReturnValue(new Promise((resolve) => (finish = resolve)))
  await render(
    <>
      {root('Rose')}
      {root('Share')}
    </>
  )
  expect(screen.getByText('Rose: starting')).toBeTruthy()
  expect(screen.getByText('Share: starting')).toBeTruthy()

  await act(async () => finish({ success: true }))

  expect(screen.getByText('Rose: ready')).toBeTruthy()
  expect(screen.getByText('Share: ready')).toBeTruthy()
  expect(runMigrations).toHaveBeenCalledTimes(1)
})

it('runs them again for a root that starts later: the data says what is left to do', async () => {
  jest.mocked(runMigrations).mockResolvedValue({ success: true })
  await render(root('Rose'))
  await act(async () => {})
  await render(root('Share'))
  await act(async () => {})

  expect(runMigrations).toHaveBeenCalledTimes(2)
})
