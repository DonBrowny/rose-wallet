import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { Check } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_OPTION_CHECK_ICON_SIZE, styles } from './category-option.styles'

export interface CategoryOptionProps {
  name: string
  look: CategoryLook
  /** The chosen category: a brand edge and a check. */
  selected?: boolean
  /** One of several that can be chosen at once (57-Categories-edit): a checkbox to TalkBack, not a radio. */
  multiple?: boolean
  /** Faded and not pressable: no more can be chosen until one is cleared. */
  dimmed?: boolean
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The check gets `${testID}-check`. */
  testID?: string
  /** Layout only: flex, margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * One category in a picker grid (60-Expense-recategorise, 57-Categories-edit): its tile over its name, and a check
 * when chosen.
 */
export function CategoryOption({
  name,
  look,
  selected = false,
  multiple = false,
  dimmed = false,
  onPress,
  showPressed = false,
  testID,
  style,
}: CategoryOptionProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={name}
      accessibilityState={dimmed ? { checked: selected, disabled: true } : { checked: selected }}
      disabled={dimmed || undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.option(selected, pressed || showPressed, dimmed), style]}
    >
      <CategoryTile look={look} />
      <Text
        variant='meta'
        weight='medium'
        align='center'
        numberOfLines={2}
        // A word wider than the tile ("Entertainment" on a narrow phone) breaks with a hyphen.
        android_hyphenationFrequency='normal'
      >
        {name}
      </Text>
      {selected ? (
        <View
          testID={testID ? `${testID}-check` : undefined}
          style={styles.check}
        >
          <Icon
            icon={Check}
            color='actionPrimaryFg'
            size={CATEGORY_OPTION_CHECK_ICON_SIZE}
          />
        </View>
      ) : null}
    </Pressable>
  )
}
