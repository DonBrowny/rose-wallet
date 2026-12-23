import { LOADING_DELAY, useAfterDelay } from '@/hooks/use-after-delay'
import { Text } from '@/ui/atoms/text/text'
import { View } from 'react-native'
import { styles } from './start-screen.styles'

interface StartScreenProps {
  /** Why the app cannot start. Shows at once. */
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
      {error || isLong ? (
        <Text
          tone={error ? 'danger' : 'muted'}
          align='center'
          paragraph
        >
          {error ?? 'Setting up app…'}
        </Text>
      ) : null}
    </View>
  )
}
