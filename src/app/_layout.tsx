import { AppStart } from '@/app-start/app-start'
import { queryClient } from '@/app-start/query-client'
import { useWaitingPhoto } from '@/hooks/use-add-receipts'
import { useReminderStart } from '@/hooks/use-reminder-start'
import { StartScreen } from '@/screens/start-screen/start-screen'
import { paintSystem } from '@/theme/paint-system'
import { ThemeRoot } from '@/theme/theme-root/theme-root'
import { DB_NAME } from '@/types/constants'
import { KeyboardSessionEnd } from '@/ui/atoms/text-field/keyboard-session'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { SheetHost } from '@/ui/organisms/bottom-sheet/sheet-host'
import { ErrorBoundary } from '@/ui/organisms/error-boundary/error-boundary'
import { QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { SQLiteProvider } from 'expo-sqlite'
import { Suspense } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { UnistylesRuntime } from 'react-native-unistyles'

// Home (`index`) sits under every screen, also one opened cold from a link such as `rosewallet://settings`, so Back
// always has somewhere to go: the on-screen Back and Android's Back both end on Home.
export const unstable_settings = { anchor: 'index' }

// Before the first screen is drawn. ThemeRoot does it again when the theme changes. Here and not in index.ts, which also
// starts the share sheet: that one is drawn over another app, and must not get a ground of its own.
paintSystem(UnistylesRuntime.getTheme(), { followsPhone: UnistylesRuntime.hasAdaptiveThemes })

export default function Root() {
  return (
    <ThemeRoot>
      <AppStart>
        {(start) => {
          if (start.status === 'ready') return <App />
          if (start.status === 'starting') return <StartScreen />
          return (
            <StartScreen
              error={start.reason}
              onRetry={start.retry}
            />
          )
        }}
      </AppStart>
    </ThemeRoot>
  )
}

function App() {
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
                <WaitingPhoto />
                <ReminderStart />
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

/** Here, in the main window, and not in the share sheet: that can start Rose while the camera is still open. */
function WaitingPhoto() {
  useWaitingPhoto()
  return null
}

/**
 * Here, in the main window, once the database is ready: plans the scan reminders at each start and return to the front,
 * and scans when Rose's own reminder was tapped. Never in the share sheet.
 */
function ReminderStart() {
  useReminderStart()
  return null
}

const rootStyles = StyleSheet.create({
  root: { flex: 1 },
})
