import { LOADING_DELAY, useAfterDelay } from '@/hooks/use-after-delay'
import { Text } from '@/ui/atoms/text/text'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { CircleAlert, RotateCw } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './start-screen.styles'

interface StartScreenProps {
  /** Why the app cannot start: the technical reason, small under what the user can do. Shows at once. */
  error?: string
  /** "Try again", with an error: starts over. */
  onRetry?: () => void
}

/**
 * Before the first screen, while the database is made ready: the theme's empty ground, so nothing flashes, and a line
 * of text only when it takes long.
 */
export function StartScreen({ error, onRetry }: StartScreenProps) {
  const isLong = useAfterDelay(LOADING_DELAY)

  return (
    <View
      testID='start-screen'
      style={styles.container}
    >
      {error ? (
        <EmptyState
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t get your data ready. Try again, and if it keeps happening, close the app and open it again.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          footnote={error}
        />
      ) : isLong ? (
        <Text
          tone='muted'
          align='center'
          paragraph
        >
          Setting up app…
        </Text>
      ) : null}
    </View>
  )
}
