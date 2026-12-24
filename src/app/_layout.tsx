import { StartScreen } from '@/screens/start-screen/start-screen'
import { getDrizzleDb } from '@/services/database/db'
import { appMigrations, runMigrations } from '@/services/migrations'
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

const db = getDrizzleDb()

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
  return (
    <ThemeRoot>
      <App />
    </ThemeRoot>
  )
}

function App() {
  const { success, error } = useMigrations(db, migrations)
  const [appMigrationsComplete, setAppMigrationsComplete] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const migrationRunning = useRef(false)

  useEffect(() => {
    if (success && !appMigrationsComplete && !migrationRunning.current) {
      migrationRunning.current = true
      runMigrations(appMigrations).then((result) => {
        if (!result.success) {
          setMigrationError(result.error ?? 'Unknown error')
        } else {
          setAppMigrationsComplete(true)
        }
      })
    }
  }, [success, appMigrationsComplete])

  if (error) return <StartScreen error={`Migration error: ${error.message}`} />
  if (migrationError) return <StartScreen error={`App migration error: ${migrationError}`} />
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
