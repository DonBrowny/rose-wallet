import { Text } from '@/ui/atoms/text/text'
import type { ActionPairProps } from '@/ui/molecules/action-pair/action-pair'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { styles } from './share-entry-sheet.styles'

export type ShareEntryState =
  /** The stand-in until #220 puts the sheets of #215 here. */
  | { kind: 'reading' }
  /** Onboarding is not finished. */
  | { kind: 'not-set-up' }
  /** What was shared is no image Rose could open, or it is too large. */
  | { kind: 'not-opened' }
  /** The database could not be made ready: why, from startErrorReason(). */
  | { kind: 'not-started'; reason: string }

export interface ShareEntrySheetProps {
  visible: boolean
  state: ShareEntryState
  /** Cancel or Close, a swipe down, a tap outside, or Android's Back. */
  onClose: () => void
  /** Rose itself, to finish setting it up. */
  onOpenRose: () => void
}

const WORDS: Record<ShareEntryState['kind'], { title: string; text: string }> = {
  reading: { title: 'Reading the screenshot', text: 'On this phone. Nothing is sent anywhere.' },
  'not-set-up': {
    title: 'Set up Rose first',
    text: 'Rose isn’t set up yet, so it didn’t read the screenshot. Once it is, share the payment again.',
  },
  'not-opened': {
    title: 'Couldn’t open the screenshot',
    text: 'Rose needs an image of up to 20 MB. Try sharing the payment again.',
  },
  'not-started': {
    title: 'Something went wrong',
    text: 'Rose couldn’t get your data ready, so it didn’t read the screenshot. Share it again, and if it keeps happening, open Rose.',
  },
}

/** What comes before the result of a shared screenshot: it is being read, or why it can't be. */
export function ShareEntrySheet({ visible, state, onClose, onOpenRose }: ShareEntrySheetProps) {
  const { title, text } = WORDS[state.kind]
  const close = { testID: 'share-entry-close', label: 'Close', onPress: onClose }
  const actions: Record<ShareEntryState['kind'], Pick<ActionPairProps, 'primary' | 'secondary'>> = {
    reading: { primary: { ...close, label: 'Cancel', kind: 'secondary' } },
    'not-set-up': {
      secondary: close,
      primary: { testID: 'share-entry-open-rose', label: 'Open Rose', onPress: onOpenRose },
    },
    'not-opened': { primary: close },
    'not-started': { primary: close },
  }

  return (
    <BottomSheet
      testID='share-entry-sheet'
      visible={visible}
      onClose={onClose}
      title={title}
      actions={actions[state.kind]}
    >
      <Text
        testID={`share-entry-${state.kind}`}
        tone='muted'
        paragraph
      >
        {text}
      </Text>
      {state.kind === 'not-started' ? (
        <Text
          variant='mono'
          tone='subtle'
          style={styles.reason}
        >
          {state.reason}
        </Text>
      ) : null}
    </BottomSheet>
  )
}
