import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLetterLook } from '@/utils/category/category-look'
import { Plus, type LucideIcon } from 'lucide-react-native'
import { Pressable, type PressableProps } from 'react-native'
import { CHIP_METRICS, chipHitSlop, chipIconColor, styles, type ChipKind, type ChipSize } from './chip.styles'

export interface ChipProps extends Pick<PressableProps, 'onPress' | 'testID' | 'testOnly_pressed'> {
  label: string
  /** A chip that cannot be picked now: faded, and taps do nothing. */
  disabled?: boolean
  /** A Lucide icon before the label, such as a category's. The add and new kinds draw a plus by default. */
  icon?: LucideIcon
  /** A category with no icon: its letter, round, in the category's colours, in place of the icon (68). */
  letter?: CategoryLetterLook
  /** Selected chips are surfaceSelected with a brandEdge border. Ignored by the add and new kinds. */
  selected?: boolean
  /** Defaults to m (38 high). Every size takes taps over at least 44 dp. */
  size?: ChipSize
  /** Defaults to choice. add is the dashed "Add your own" chip, new the dashed "+ New" of a category picker. */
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
 * A choice the user taps: a category (with its icon), a filter or an amount preset. The icon takes the
 * label's colour, not the category's; only a category's letter has its colours.
 */
export function Chip({
  label,
  icon,
  letter,
  selected = false,
  size = 'm',
  kind = 'choice',
  tabular = false,
  stretch = false,
  disabled = false,
  accessibilityLabel,
  ...rest
}: ChipProps) {
  const glyph = icon ?? (kind === 'choice' ? undefined : Plus)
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
      {letter ? (
        <CategoryTile
          look={letter}
          size={20}
          testID={rest.testID ? `${rest.testID}-tile` : undefined}
          style={styles.letter}
        />
      ) : glyph ? (
        <Icon
          icon={glyph}
          testID={rest.testID ? `${rest.testID}-icon` : undefined}
          size={metrics.iconSize}
          color={chipIconColor(isSelected, kind)}
        />
      ) : null}
      <Text
        variant={metrics.text}
        weight={kind === 'new' ? 'medium' : undefined}
        tabular={tabular}
        numberOfLines={1}
        style={styles.label(isSelected, kind)}
      >
        {label}
      </Text>
    </Pressable>
  )
}
