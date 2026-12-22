import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronDown, Sparkle } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CHEVRON_SIZE, DETECTED_ICON_SIZE, ROLE_ICON_SIZE, styles } from './column-role-card.styles'
import { COLUMN_ROLES, type ColumnRoleChoice } from './column-roles'

export interface ColumnRoleCardProps {
  /** The column's name in the header row. */
  header: string
  /** A few values from the column, as text. */
  samples: string[]
  role: ColumnRoleChoice
  /** Rose marked this role, and the user has not changed it. */
  detected?: boolean
  /** The role button: opens the role sheet. */
  onChangeRole: () => void
  /** Under the row, behind a hairline: the amount column's markers. */
  children?: ReactNode
  /** Draws the role button pressed without a touch: for the gallery. */
  showPressed?: boolean
  /** The card; the role button gets `${testID}-role`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * One statement column in the template builder (42 to 46): its name, some values, a "Detected" tag, and the button
 * that says what it holds. A marked column has a solid brandEdge border; a Not used one is dashed and muted.
 */
export function ColumnRoleCard({
  header,
  samples,
  role,
  detected = false,
  onChangeRole,
  children,
  showPressed = false,
  testID,
  style,
}: ColumnRoleCardProps) {
  const marked = role !== 'none'
  const info = COLUMN_ROLES[role]
  return (
    <View
      testID={testID}
      style={[styles.card(marked), style]}
    >
      <View style={styles.row}>
        <View style={styles.text}>
          <Text
            weight='semibold'
            tone={marked ? 'primary' : 'muted'}
            numberOfLines={1}
          >
            {header}
          </Text>
          <Text
            variant='mono'
            tone='subtle'
            numberOfLines={1}
            style={styles.samples}
          >
            {samples.length > 0 ? samples.join(' · ') : 'No values'}
          </Text>
          {detected && marked ? (
            <View style={styles.detected}>
              <Icon
                icon={Sparkle}
                color='brandLink'
                size={DETECTED_ICON_SIZE}
              />
              <Text
                variant='meta'
                tone='brand'
              >
                Detected
              </Text>
            </View>
          ) : null}
        </View>
        <Pressable
          testID={testID ? `${testID}-role` : undefined}
          accessibilityRole='button'
          accessibilityLabel={`${header}: ${marked ? info.title : 'not used'}. Change`}
          onPress={onChangeRole}
          style={({ pressed }) => styles.button(marked, pressed || showPressed)}
        >
          <Icon
            icon={info.icon}
            color={marked ? 'brandOnSelected' : 'iconSubtle'}
            size={ROLE_ICON_SIZE}
          />
          <Text
            variant='caption'
            weight={marked ? 'semibold' : 'regular'}
            numberOfLines={1}
            style={styles.buttonLabel(marked)}
          >
            {info.short}
          </Text>
          <Icon
            icon={ChevronDown}
            color={marked ? 'brandOnSelected' : 'textMuted'}
            size={CHEVRON_SIZE}
          />
        </Pressable>
      </View>
      {children ? <View style={styles.extra}>{children}</View> : null}
    </View>
  )
}
