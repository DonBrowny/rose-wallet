import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Plus, type LucideIcon } from 'lucide-react-native'
import { Pressable, type PressableProps } from 'react-native'
import { CHIP_METRICS, chipHitSlop, chipIconColor, styles, type ChipKind, type ChipSize } from './chip.styles'

export interface ChipProps extends Pick<PressableProps, 'onPress' | 'testID' | 'testOnly_pressed'> {
  label: string
  /** A chip that cannot be picked now: faded, and taps do nothing. */
  disabled?: boolean
  /** A Lucide icon before the label, such as a category's. The add kind draws a plus by default. */
  icon?: LucideIcon
  /** Selected chips are surfaceSelected with a brandEdge border. Ignored by the add kind. */
  selected?: boolean
  /** Defaults to m (38 high). Every size takes taps over at least 44 dp. */
  size?: ChipSize
  /** Defaults to choice. add is the dashed "Add your own" chip. */
  kind?: ChipKind
  /** Same-width digits, for amount presets such as ₹40,000. */
  tabular?: boolean
  /**
   * Fills the width it is given, with the label in the middle, instead of being as wide as its label.
   * For chips of equal width, such as the budget presets laid out in two columns.
   */
  stretch?: boolean
  /** What TalkBack reads. Defaults to the label. */
  accessibilityLabel?: string
}

/**
 * A choice the user taps: a category (with its icon), a filter or an amount preset. Category colours
 * are not used here: the icon takes the label's colour.
 */
export function Chip({
  label,
  icon,
  selected = false,
  size = 'm',
  kind = 'choice',
  tabular = false,
  stretch = false,
  disabled = false,
  accessibilityLabel,
  ...rest
}: ChipProps) {
  const glyph = icon ?? (kind === 'add' ? Plus : undefined)
  const isSelected = kind === 'choice' && selected
  const metrics = CHIP_METRICS[size]

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: kind === 'choice' ? isSelected : undefined, disabled }}
      hitSlop={chipHitSlop(size)}
      style={({ pressed }) => styles.chip(size, kind, isSelected, pressed, disabled, glyph != null, stretch)}
    >
      {glyph ? (
        <Icon
          icon={glyph}
          testID={rest.testID ? `${rest.testID}-icon` : undefined}
          size={metrics.iconSize}
          color={chipIconColor(isSelected)}
        />
      ) : null}
      <Text
        variant={metrics.text}
        tabular={tabular}
        numberOfLines={1}
        style={styles.label(isSelected)}
      >
        {label}
      </Text>
    </Pressable>
  )
}
