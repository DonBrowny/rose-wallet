import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { CircleAlert, RotateCw } from 'lucide-react-native'
import { ReactNode } from 'react'
import { FallbackProps, ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary'
import { View } from 'react-native'
import { styles } from './error-boundary.style'

function DefaultFallback({ resetErrorBoundary }: FallbackProps) {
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
        onAction={resetErrorBoundary}
      />
    </View>
  )
}

interface ErrorBoundaryProps {
  children: ReactNode
}

export function ErrorBoundary({ children }: ErrorBoundaryProps) {
  return (
    <ReactErrorBoundary
      FallbackComponent={DefaultFallback}
      onError={(error, info) => console.error('Unhandled error caught by ErrorBoundary', error, info)}
    >
      {children}
    </ReactErrorBoundary>
  )
}
