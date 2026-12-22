import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { INFO_NOTE_ICON_SIZE, styles, type InfoNoteTone } from './info-note.styles'

export interface InfoNoteProps {
  /** A short note: "Six months of history, held on this phone." */
  text: string
  /** An icon before the text, in brandLink. The privacy notes have none. */
  icon?: LucideIcon
  /** A link after the text, such as "Export as CSV". Needs onLinkPress. */
  linkLabel?: string
  onLinkPress?: () => void
  /** The link is drawn in textSubtle and does nothing: while its action runs ("Exporting…"). */
  linkDisabled?: boolean
  /** Draws the pressed state without a touch: for the gallery. */
  showPressed?: boolean
  /** default (a card) or inset (a well). */
  tone?: InfoNoteTone
  /** The card gets it; with a link, the touch target gets `${testID}-link`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A quiet note in a card: an optional icon, a line or two of text, and an optional link at the end. With a link,
 * the whole card is the touch target, so it is at least 44 dp high where the link text alone is 19.
 */
export function InfoNote({
  text,
  icon,
  linkLabel,
  onLinkPress,
  linkDisabled = false,
  showPressed = false,
  tone = 'default',
  testID,
  style,
}: InfoNoteProps) {
  const hasLink = Boolean(linkLabel && onLinkPress)

  function card(pressed: boolean, cardStyle?: StyleProp<ViewStyle>) {
    return (
      <Surface
        testID={testID}
        tone={tone}
        style={[styles.note, pressed && styles.pressed, cardStyle]}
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
          {hasLink ? (
            <>
              {' '}
              <Text
                testID={testID ? `${testID}-link-label` : undefined}
                variant='meta'
                weight='medium'
                tone={linkDisabled ? 'subtle' : 'brand'}
                paragraph
              >
                {linkLabel}
              </Text>
            </>
          ) : null}
        </Text>
      </Surface>
    )
  }

  if (!hasLink) return card(false, style)
  return (
    <Pressable
      testID={testID ? `${testID}-link` : undefined}
      accessibilityRole='link'
      accessibilityLabel={`${text} ${linkLabel}`}
      accessibilityState={{ disabled: linkDisabled }}
      disabled={linkDisabled}
      onPress={onLinkPress}
      style={style}
    >
      {({ pressed }) => card(!linkDisabled && (pressed || showPressed))}
    </Pressable>
  )
}
