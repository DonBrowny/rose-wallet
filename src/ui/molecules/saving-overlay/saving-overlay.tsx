import { Scrim } from '@/ui/atoms/scrim/scrim'
import { Spinner } from '@/ui/atoms/spinner/spinner'
import { Text } from '@/ui/atoms/text/text'
import { useEffect } from 'react'
import { AccessibilityInfo, BackHandler, View } from 'react-native'
import { styles } from './saving-overlay.styles'

export interface SavingOverlayProps {
  /** What runs: "Saving your expense…" */
  title: string
  /** What it waits for. */
  note?: string
  /** False holds the spinner still, for screenshots. */
  animate?: boolean
  /** The layer. The card gets `${testID}-card`. */
  testID?: string
}

/**
 * Over a form while it is saved: a scrim that takes every touch, and a card that says what runs. Render it last, in a view
 * that fills the screen, only while it shows, and hide what is under it from TalkBack (`no-hide-descendants`). It is no
 * Modal: a sheet or a toast is drawn over it.
 *
 * There is no way out of it but the end of the save: the scrim lies over the app bar, and Android's Back does nothing.
 */
export function SavingOverlay({ title, note, animate, testID }: SavingOverlayProps) {
  const spoken = [title.replace(/…$/, ''), note].filter(Boolean).join('. ')

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(spoken)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: that a file has come is no news
  }, [])

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => true)
    return () => back.remove()
  }, [])

  return (
    <View
      testID={testID}
      style={styles.layer}
    >
      <Scrim />
      <View
        testID={testID && `${testID}-card`}
        accessible
        accessibilityLabel={spoken}
        accessibilityState={{ busy: true }}
        style={styles.card}
      >
        <Spinner
          size='l'
          animate={animate}
        />
        <Text
          variant='title'
          align='center'
          style={styles.title}
        >
          {title}
        </Text>
        {note ? (
          <Text
            variant='caption'
            tone='muted'
            align='center'
            paragraph
            style={styles.note}
          >
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  )
}
