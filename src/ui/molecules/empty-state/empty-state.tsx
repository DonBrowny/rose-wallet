import { Button } from '@/ui/atoms/button/button'
import { HeroTile } from '@/ui/atoms/hero-tile/hero-tile'
import type { HeroTileTone } from '@/ui/atoms/hero-tile/hero-tile.styles'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './empty-state.styles'

export interface EmptyStateProps {
  /** The icon in the tile: what is missing, or a warning sign for an error. */
  icon: LucideIcon
  /** The tile's colours: neutral (default), positive for a success (38), warning for a failure (39). */
  tone?: Extract<HeroTileTone, 'neutral' | 'positive' | 'warning'>
  /** "No imports yet", "Something went wrong". A header for TalkBack. */
  title: string
  /** What it means and what to do: "Statements you import show up here…". */
  text?: string
  /** The one primary button: "Import a statement", "Try again". Needs onAction. */
  actionLabel?: string
  /** An icon before the button's label. */
  actionIcon?: LucideIcon
  onAction?: () => void
  /** A small line under the button, such as an error code: "Error DB-READ-02". */
  footnote?: string
  /** The button gets `${testID}-action`, the tile `${testID}-tile`, the title's frame `${testID}-title`. */
  testID?: string
  /** Layout only: margins and padding, such as the space above the panel on a screen. */
  style?: StyleProp<ViewStyle>
}

/**
 * The centre of a screen with nothing to show: an icon tile, a title, a line of text and one primary
 * button. Also used for errors, with an optional small line under the button. The second design round
 * calls it StatePanel.
 */
export function EmptyState({
  icon,
  tone = 'neutral',
  title,
  text,
  actionLabel,
  actionIcon,
  onAction,
  footnote,
  testID,
  style,
}: EmptyStateProps) {
  return (
    <View
      testID={testID}
      style={[styles.panel, style]}
    >
      <HeroTile
        testID={testID ? `${testID}-tile` : undefined}
        icon={icon}
        tone={tone}
        size={56}
      />
      {/* Display text sits in a frame of its own (see Text), so the panel's width is given to a wrapper. */}
      <View
        testID={testID ? `${testID}-title` : undefined}
        style={styles.title}
      >
        <Text
          variant='headingMd'
          align='center'
          accessibilityRole='header'
        >
          {title}
        </Text>
      </View>
      {text ? (
        <Text
          tone='muted'
          align='center'
          paragraph
          style={styles.text}
        >
          {text}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          testID={testID ? `${testID}-action` : undefined}
          label={actionLabel}
          icon={actionIcon}
          onPress={onAction}
          style={styles.action}
        />
      ) : null}
      {footnote ? (
        <Text
          variant='mono'
          tone='subtle'
          align='center'
          style={styles.footnote}
        >
          {footnote}
        </Text>
      ) : null}
    </View>
  )
}
