import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { BANNER_CHEVRON_SIZE, BANNER_COLORS, BANNER_ICON_SIZE, styles, type BannerTone } from './banner.styles'

export interface BannerProps {
  icon: LucideIcon
  /** "3 messages read on-device", "August’s budget is used up". */
  title: string
  /** A second line: "Review before they join your ledger". */
  text?: string
  /** info (the default) or danger. */
  tone?: BannerTone
  /** The whole banner is one button. Without an action label it ends in a chevron. */
  onPress?: () => void
  /** A word at the end instead of the chevron, such as "Adjust". Needs onPress. */
  actionLabel?: string
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The icon gets `${testID}-icon`, the chevron `${testID}-chevron`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A tinted strip at the top of a list that says one thing and leads somewhere: messages to review, a
 * budget that is used up. TalkBack reads it as one button: "August’s budget is used up, ₹4,300 over,
 * with 13 days left, Adjust".
 */
export function Banner({
  icon,
  title,
  text,
  tone = 'info',
  onPress,
  actionLabel,
  showPressed = false,
  testID,
  style,
}: BannerProps) {
  const colors = BANNER_COLORS[tone]
  const label = [title, text, onPress ? actionLabel : undefined].filter(Boolean).join(', ')

  const content = (
    <>
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        size={BANNER_ICON_SIZE}
        color={colors.icon}
      />
      <View style={styles.text}>
        <Text
          weight='medium'
          style={styles.title(tone)}
        >
          {title}
        </Text>
        {text ? (
          <Text
            variant='meta'
            style={styles.body(tone)}
          >
            {text}
          </Text>
        ) : null}
      </View>
      {onPress && actionLabel ? (
        <Text
          variant='caption'
          weight='semibold'
          style={styles.action(tone)}
        >
          {actionLabel}
        </Text>
      ) : null}
      {onPress && !actionLabel ? (
        <Icon
          testID={testID ? `${testID}-chevron` : undefined}
          icon={ChevronRight}
          size={BANNER_CHEVRON_SIZE}
          color={colors.action}
        />
      ) : null}
    </>
  )

  if (!onPress) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityLabel={label}
        style={[styles.banner(tone, showPressed), style]}
      >
        {content}
      </View>
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.banner(tone, pressed || showPressed), style]}
    >
      {content}
    </Pressable>
  )
}
