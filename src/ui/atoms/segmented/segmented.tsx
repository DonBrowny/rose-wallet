import { Icon } from '@/ui/atoms/icon/icon'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { SEGMENT_HIT_SLOP, SEGMENT_ICON_SIZE, styles } from './segmented.styles'

export interface SegmentedOption<T extends string> {
  value: T
  icon: LucideIcon
  /** The option has only an icon, so TalkBack reads this: "Card view", "List view". */
  accessibilityLabel: string
}

export interface SegmentedProps<T extends string> {
  /** Two options in the designs (card view, list view). */
  options: SegmentedOption<T>[]
  /** The selected option. The control is controlled: it shows this until the caller changes it. */
  value: T
  /** Called with an option's value when it is tapped, unless it is already selected. */
  onChange: (value: T) => void
  /** What the options choose, read by TalkBack: "View". */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** Icon options in an inset well; the selected one is filled like a primary button (13, 14). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  style,
  testID,
}: SegmentedProps<T>) {
  return (
    <View
      testID={testID}
      accessibilityRole='radiogroup'
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, style]}
    >
      {options.map((option) => {
        const selected = option.value === value

        return (
          <Pressable
            key={option.value}
            accessibilityRole='radio'
            accessibilityLabel={option.accessibilityLabel}
            accessibilityState={{ checked: selected }}
            hitSlop={SEGMENT_HIT_SLOP}
            onPress={() => {
              if (!selected) onChange(option.value)
            }}
            style={styles.option(selected)}
          >
            <Icon
              icon={option.icon}
              color={selected ? 'actionPrimaryFg' : 'textSubtle'}
              size={SEGMENT_ICON_SIZE}
            />
          </Pressable>
        )
      })}
    </View>
  )
}
