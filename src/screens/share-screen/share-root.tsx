import { AppStart, type StartState } from '@/app-start/app-start'
import { queryClient } from '@/app-start/query-client'
import { startErrorReason } from '@/services/migrations/start-error-reason'
import { SheetWindowRoot } from '@/theme/theme-root/sheet-window-root'
import { KeyboardSessionEnd } from '@/ui/atoms/text-field/keyboard-session'
import { SheetHost } from '@/ui/organisms/bottom-sheet/sheet-host'
import { QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { ShareScreen } from './share-screen'

/**
 * Rose over another app: the React root of the see-through window that modules/rose-share opens for an image shared from
 * Android's share drawer. index.ts registers it beside the app's own root (src/app/_layout.tsx), and either can be the
 * first to start. It has no ground, no ThemeRoot and no screens: what is behind the sheet is the other app.
 */
export function ShareRoot() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SheetWindowRoot>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <SheetHost isOverOtherApp>
              <ErrorBoundary
                fallbackRender={({ error }) => <ShareScreen start={failedStart(error)} />}
                onError={(error, info) => console.error('Unhandled error in the share sheet', error, info)}
              >
                <AppStart>{(start) => <ShareScreen start={start} />}</AppStart>
              </ErrorBoundary>
            </SheetHost>
            {/* The sheet has text fields that go while they have the focus, and Android's Back could be lost then. */}
            <KeyboardSessionEnd />
          </QueryClientProvider>
        </KeyboardProvider>
      </SheetWindowRoot>
    </GestureHandlerRootView>
  )
}

function failedStart(error: unknown): StartState {
  return { status: 'failed', reason: startErrorReason(error), retry: () => {} }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
})
