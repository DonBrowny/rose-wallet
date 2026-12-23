import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { CircleAlert, RotateCw } from 'lucide-react-native'
import { ReactNode } from 'react'
import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary'
import { View } from 'react-native'
import { styles } from './error-boundary.styles'

export interface AppErrorProps {
  onRetry: () => void
}

/** What the user sees in place of the app after an error nothing else caught. */
export function AppError({ onRetry }: AppErrorProps) {
  return (
    <View
      testID='app-error'
      style={styles.container}
    >
      <EmptyState
        icon={CircleAlert}
        title='Something went wrong'
        text='The app hit an unexpected error. You can try again, or restart the app if it keeps happening.'
        actionLabel='Try again'
        actionIcon={RotateCw}
        onAction={onRetry}
      />
    </View>
  )
}

export interface ErrorBoundaryProps {
  children: ReactNode
}

/** Around the whole app: an error while drawing it shows AppError, and "Try again" draws the app again. */
export function ErrorBoundary({ children }: ErrorBoundaryProps) {
  return (
    <ReactErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => <AppError onRetry={resetErrorBoundary} />}
      onError={(error, info) => console.error('Unhandled error caught by ErrorBoundary', error, info)}
    >
      {children}
    </ReactErrorBoundary>
  )
}
