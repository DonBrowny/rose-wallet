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
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The check gets `${testID}-check`. */
  testID?: string
  /** Layout only: flex, margins. */
  style?: StyleProp<ViewStyle>
}

/** One category in a picker grid (60-Expense-recategorise): its tile over its name, and a check when chosen. */
export function CategoryOption({
  name,
  look,
  selected = false,
  onPress,
  showPressed = false,
  testID,
  style,
}: CategoryOptionProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='radio'
      accessibilityLabel={name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option(selected, pressed || showPressed), style]}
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
