import Root from '@/app/_layout'
import { sessionEnd } from '@/test-utils/android-keyboard'
import { settle } from '@/test-utils/settle'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'

// The app's root layout, with a screen that has a field in place of the router. Not in src/app: every file there is a
// route.
function MockScreen() {
  const [shown, setShown] = useState(true)
  return shown ? (
    <TextField
      testID='field'
      onSubmitEditing={() => setShown(false)}
    />
  ) : null
}

jest.mock('expo-router', () => {
  const Stack = Object.assign(() => <MockScreen />, { Screen: () => null })
  return { ...jest.requireActual('expo-router'), Stack }
})
jest.mock('expo-sqlite', () => ({ SQLiteProvider: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: () => ({ success: true }) }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => ({}) }))
jest.mock('@/services/migrations', () => ({
  appMigrations: [],
  runMigrations: () => Promise.resolve({ success: true }),
}))

describe('the root layout', () => {
  it('has the view that ends the keyboard’s session, so Android’s Back works after a field is gone', async () => {
    await render(<Root />)
    await fireEvent(await screen.findByTestId('field'), 'focus')

    await fireEvent(screen.getByTestId('field'), 'submitEditing')
    await settle(1)

    expect(screen.queryByTestId('field')).toBeNull()
    expect(sessionEnd()).not.toBeNull()
  })
})
