import { StartScreen } from '@/screens/start-screen/start-screen'
import { getDrizzleDb } from '@/services/database/db'
import { appMigrations, runMigrations } from '@/services/migrations'
import { startErrorReason } from '@/services/migrations/start-error-reason'
import { ThemeRoot } from '@/theme/theme-root/theme-root'
import { DB_NAME } from '@/types/constants'
import { KeyboardSessionEnd } from '@/ui/atoms/text-field/keyboard-session'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { SheetHost } from '@/ui/organisms/bottom-sheet/sheet-host'
import { ErrorBoundary } from '@/ui/organisms/error-boundary/error-boundary'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { Stack } from 'expo-router'
import { SQLiteProvider } from 'expo-sqlite'
import { Suspense, useEffect, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import migrations from '../drizzle/migrations'

// Home (`index`) sits under every screen, also one opened cold from a link such as `rosewallet://settings`, so Back
// always has somewhere to go: the on-screen Back and Android's Back both end on Home.
export const unstable_settings = { anchor: 'index' }

const ONE_MINUTE = 1000 * 60

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: ONE_MINUTE,
      retry: 1,
    },
  },
})

export default function Root() {
  const [attempt, setAttempt] = useState(0)

  return (
    <ThemeRoot>
      {/* With a new key it starts over, from opening the database, as a restart of the app does. */}
      <OpenDatabase
        key={attempt}
        onRetry={() => setAttempt((count) => count + 1)}
      />
    </ThemeRoot>
  )
}

interface StartProps {
  /** "Try again" on the start screen, after an error. */
  onRetry: () => void
}

type Db = ReturnType<typeof getDrizzleDb>

/** Not when this file loads: an error there comes before anything is drawn, so nothing could show it. */
function openDatabase(): { db: Db } | { error: string } {
  try {
    return { db: getDrizzleDb() }
  } catch (error) {
    return { error: startErrorReason(error) }
  }
}

function OpenDatabase({ onRetry }: StartProps) {
  const [opened] = useState(openDatabase)

  if ('error' in opened) {
    return (
      <StartScreen
        error={`Database error: ${opened.error}`}
        onRetry={onRetry}
      />
    )
  }
  return (
    <App
      db={opened.db}
      onRetry={onRetry}
    />
  )
}

function App({ db, onRetry }: StartProps & { db: Db }) {
  const { success, error } = useMigrations(db, migrations)
  const [appMigrationsComplete, setAppMigrationsComplete] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const migrationRunning = useRef(false)

  useEffect(() => {
    if (success && !appMigrationsComplete && !migrationRunning.current) {
      migrationRunning.current = true
      runMigrations(appMigrations)
        .then((result) => {
          if (!result.success) {
            setMigrationError(result.error ?? 'Unknown error')
          } else {
            setAppMigrationsComplete(true)
          }
        })
        // runMigrations does not reject. If it ever does, the user must not wait on "Setting up app…" for good.
        .catch((reason) => setMigrationError(startErrorReason(reason)))
    }
  }, [success, appMigrationsComplete])

  const startError = error
    ? `Migration error: ${startErrorReason(error)}`
    : migrationError && `App migration error: ${migrationError}`
  if (startError) {
    return (
      <StartScreen
        error={startError}
        onRetry={onRetry}
      />
    )
  }
  if (!success || !appMigrationsComplete) return <StartScreen />

  return (
    // Gestures (the slider's drag, for one) need this root around the app.
    <GestureHandlerRootView style={rootStyles.root}>
      <ErrorBoundary>
        <Suspense fallback={<StartScreen />}>
          <KeyboardProvider>
            <QueryClientProvider client={queryClient}>
              <SQLiteProvider
                databaseName={DB_NAME}
                options={{ enableChangeListener: true }}
                useSuspense
              >
                {/* BottomSheet (src/ui) presents its sheets here: above the screens. While a sheet is open,
                    TalkBack cannot reach the screens. */}
                <SheetHost>
                  <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen
                      name='index'
                      options={{ headerShown: false }}
                    />
                    <Stack.Screen
                      name='(shared)'
                      options={{ headerShown: false }}
                    />
                    <Stack.Screen
                      name='onboarding'
                      options={{ headerShown: false }}
                    />
                  </Stack>
                </SheetHost>
                {/* Over the screens and outside SheetHost, so TalkBack reaches a toast while a sheet is open. */}
                <ToastHost />
                {/* Without it, Android's Back can be lost once a text input that had the focus is removed. */}
                <KeyboardSessionEnd />
              </SQLiteProvider>
            </QueryClientProvider>
          </KeyboardProvider>
        </Suspense>
      </ErrorBoundary>
    </GestureHandlerRootView>
  )
}

const rootStyles = StyleSheet.create({
  root: { flex: 1 },
})
