import { LOADING_DELAY, useAfterDelay } from '@/hooks/use-after-delay'
import { Text } from '@/ui/atoms/text/text'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { CircleAlert } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './start-screen.styles'

interface StartScreenProps {
  /** Why the app cannot start: the technical reason, small under what the user can do. Shows at once. */
  error?: string
}

/**
 * Before the first screen, while the database is made ready: the theme's empty ground, so nothing flashes, and a line
 * of text only when it takes long.
 */
export function StartScreen({ error }: StartScreenProps) {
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
          text='Rose couldn’t get your data ready. Close the app and open it again.'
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
