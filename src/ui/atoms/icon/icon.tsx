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
  const label = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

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
