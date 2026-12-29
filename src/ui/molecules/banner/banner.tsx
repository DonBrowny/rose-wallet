import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import {
  BANNER_CHEVRON_SIZE,
  BANNER_COLORS,
  BANNER_ICON_SIZE,
  bannerRippleProps,
  styles,
  type BannerTone,
} from './banner.styles'
import { moreNoticesLabel } from './more-notices'

// A Pressable takes its ripple colour as a prop. withUnistyles maps it from the theme, one per tone.
const RIPPLE_PRESSABLE = {
  info: withUnistyles(Pressable, bannerRippleProps('info')),
  danger: withUnistyles(Pressable, bannerRippleProps('danger')),
} satisfies Record<BannerTone, unknown>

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
  /** How many banners a BannerStack has behind this one. TalkBack reads it last: "2 more notices". */
  moreNotices?: number
  /** The frame (fill and edge). The icon gets `${testID}-icon`, the chevron `${testID}-chevron`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A tinted strip at the top of a list that says one thing and leads somewhere: messages to review, a
 * budget that is used up. TalkBack reads it as one button: "August’s budget is used up, ₹4,300 over,
 * with 13 days left, Adjust". Pressed, it keeps its fill and shows the Android ripple in its edge colour.
 */
export function Banner({
  icon,
  title,
  text,
  tone = 'info',
  onPress,
  actionLabel,
  moreNotices,
  testID,
  style,
}: BannerProps) {
  const colors = BANNER_COLORS[tone]
  const label = [title, text, onPress ? actionLabel : undefined, moreNoticesLabel(moreNotices)]
    .filter((part) => part !== undefined && part !== '')
    // A sentence has its own full stop: no comma after it.
    .reduce((said, part) => `${said}${/[.!?]$/.test(said ?? '') ? ' ' : ', '}${part}`)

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
        style={[styles.banner(tone), style]}
      >
        <View style={styles.content}>{content}</View>
      </View>
    )
  }

  const RipplePressable = RIPPLE_PRESSABLE[tone]

  // The frame clips the ripple to its rounded corners (overflow hidden).
  return (
    <View
      testID={testID}
      style={[styles.banner(tone), style]}
    >
      <RipplePressable
        accessibilityRole='button'
        accessibilityLabel={label}
        onPress={onPress}
        style={styles.content}
      >
        {content}
      </RipplePressable>
    </View>
  )
}
