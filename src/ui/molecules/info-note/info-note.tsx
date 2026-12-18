import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { INFO_NOTE_ICON_SIZE, styles, type InfoNoteTone } from './info-note.styles'

export interface InfoNoteProps {
  /** A short note: "Six months of history, held on this phone." */
  text: string
  /** An icon before the text, in brandLink. The privacy notes have none. */
  icon?: LucideIcon
  /** A link after the text, such as "Export as CSV". Needs onLinkPress. */
  linkLabel?: string
  onLinkPress?: () => void
  /** default (a card) or inset (a well). */
  tone?: InfoNoteTone
  /** The link gets `${testID}-link`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** A quiet note in a card: an optional icon, a line or two of text, and an optional link at the end. */
export function InfoNote({ text, icon, linkLabel, onLinkPress, tone = 'default', testID, style }: InfoNoteProps) {
  return (
    <Surface
      testID={testID}
      tone={tone}
      style={[styles.note, style]}
    >
      {icon ? (
        <View style={styles.icon}>
          <Icon
            icon={icon}
            size={INFO_NOTE_ICON_SIZE}
            color='brandLink'
          />
        </View>
      ) : null}
      <Text
        variant='meta'
        tone='muted'
        paragraph
        style={styles.text}
      >
        {text}
        {linkLabel && onLinkPress ? (
          <>
            {' '}
            <Text
              testID={testID ? `${testID}-link` : undefined}
              variant='meta'
              weight='medium'
              tone='brand'
              paragraph
              accessibilityRole='link'
              onPress={onLinkPress}
            >
              {linkLabel}
            </Text>
          </>
        ) : null}
      </Text>
    </Surface>
  )
}
