import { Badge } from '@/ui/atoms/badge/badge'
import type { BadgeTone } from '@/ui/atoms/badge/badge.styles'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  SETTINGS_ROW_CHEVRON_SIZE,
  SETTINGS_ROW_ICON_SIZE,
  settingsRowIconColor,
  styles,
  type SettingsRowTone,
} from './settings-row.styles'

export interface SettingsRowBadge {
  label: string
  tone?: BadgeTone
}

export interface SettingsRowProps {
  icon: LucideIcon
  title: string
  /** The line under the title: "₹60,000 · resets on the 1st". */
  subtitle?: string
  /** A short state before the chevron: `{ label: '3 to review', tone: 'selected' }`, `{ label: 'On', tone: 'positive' }`. */
  badge?: SettingsRowBadge
  onPress?: () => void
  /** default, or danger for a row that removes something (Reset app). */
  tone?: SettingsRowTone
  /** The chevron at the end. Defaults to on, except in the danger tone (the screens draw none there). */
  chevron?: boolean
  /** A row on its own, with its own card edge. By default the row sits in a group card that draws the edge. */
  framed?: boolean
  /** The hairline under the row, between rows of a group card. Not drawn on a framed row. */
  divider?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The icon gets `${testID}-icon`, the chevron `${testID}-chevron`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A row of the Settings screen: an icon, a title and a subtitle, an optional badge and a chevron.
 * The danger tone is the second design round's DangerRow.
 */
export function SettingsRow({
  icon,
  title,
  subtitle,
  badge,
  onPress,
  tone = 'default',
  chevron = tone === 'default',
  framed = false,
  divider = false,
  showPressed = false,
  testID,
  style,
}: SettingsRowProps) {
  const label = [title, subtitle, badge?.label].filter(Boolean).join(', ')

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row(framed, pressed || showPressed, divider), style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        size={SETTINGS_ROW_ICON_SIZE}
        color={settingsRowIconColor(tone)}
      />
      <View style={styles.text}>
        <Text
          weight='medium'
          style={styles.title(tone)}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant='meta'
            tone='subtle'
            style={styles.subtitle}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge ? (
        <View>
          <Badge
            label={badge.label}
            tone={badge.tone}
          />
        </View>
      ) : null}
      {chevron ? (
        <Icon
          testID={testID ? `${testID}-chevron` : undefined}
          icon={ChevronRight}
          size={SETTINGS_ROW_CHEVRON_SIZE}
          color='iconSubtle'
        />
      ) : null}
    </Pressable>
  )
}
