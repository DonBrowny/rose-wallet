import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { ChevronDown } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_FIELD_CHEVRON_SIZE, styles } from './category-field.styles'

export interface CategoryFieldProps {
  /** Shown above the field, in the label style: "Category". */
  label: string
  /** The category's name. */
  value: string
  look: CategoryLook
  /** Opens the picker. */
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The tile gets `${testID}-tile`. */
  testID?: string
  /** Layout of the whole block: label and field. */
  style?: StyleProp<ViewStyle>
}

/** A field that shows a category and opens a picker for it (59-Expense-edit): TextField's box, a tile and a chevron. */
export function CategoryField({ label, value, look, onPress, showPressed = false, testID, style }: CategoryFieldProps) {
  return (
    <View style={[styles.container, style]}>
      <Text
        variant='label'
        tone='subtle'
        // The field reads the label itself.
        importantForAccessibility='no'
      >
        {label}
      </Text>
      <Pressable
        testID={testID}
        accessibilityRole='button'
        accessibilityLabel={`${label}, ${value}`}
        accessibilityHint='Opens the categories'
        onPress={onPress}
        style={({ pressed }) => styles.field(pressed || showPressed)}
      >
        <CategoryTile
          testID={testID ? `${testID}-tile` : undefined}
          look={look}
          size={26}
        />
        <Text
          numberOfLines={1}
          style={styles.value}
        >
          {value}
        </Text>
        <Icon
          icon={ChevronDown}
          color='iconSubtle'
          size={CATEGORY_FIELD_CHEVRON_SIZE}
        />
      </Pressable>
    </View>
  )
}
