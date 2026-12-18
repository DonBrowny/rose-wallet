import type { LucideIcon } from 'lucide-react-native'
import { useUnistyles } from 'react-native-unistyles'
import { ICON_SIZE, ICON_STROKE_WIDTH, resolveIconColor, type IconColor } from './icon.styles'

export interface IconProps {
  /** A Lucide icon component, such as `Plus` from lucide-react-native. */
  icon: LucideIcon
  /** A theme colour by name, or a function of the theme. Defaults to textPrimary. */
  color?: IconColor
  /** Width and height in dp. Defaults to 20. */
  size?: number
  /** Line width at 24 dp; it scales with the size. Defaults to 1.5, the weight the designs draw. */
  strokeWidth?: number
  /** Give a label only when the icon says something no text beside it says. Otherwise TalkBack skips it. */
  accessibilityLabel?: string
  testID?: string
}

/** A Lucide icon in a theme colour. Use it instead of reading the theme to colour an icon. */
export function Icon({
  icon: Glyph,
  color = 'textPrimary',
  size = ICON_SIZE,
  strokeWidth = ICON_STROKE_WIDTH,
  accessibilityLabel,
  testID,
}: IconProps) {
  const { theme } = useUnistyles()
  // Lucide adds aria-hidden="true" unless the icon gets an aria-*, role or title prop, so it would mark a
  // labelled icon hidden. Set aria-hidden here in both cases. TalkBack goes by the other props: only React
  // Native's JS View reads aria-hidden, and react-native-svg renders its native view without one.
  const label = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel, 'aria-hidden': false }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true }

  return (
    <Glyph
      {...label}
      testID={testID}
      color={resolveIconColor(theme, color)}
      size={size}
      strokeWidth={strokeWidth}
    />
  )
}
