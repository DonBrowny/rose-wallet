import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Plus } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { NEW_CATEGORY_OPTION_ICON_SIZE, styles } from './new-category-option.styles'

export interface NewCategoryOptionProps {
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery. */
  showPressed?: boolean
  testID?: string
  /** Layout only: flex, margins. */
  style?: StyleProp<ViewStyle>
}

/** "+ New", the last cell of a category grid (69): dashed, in brandLink, the size of a CategoryOption. */
export function NewCategoryOption({ onPress, showPressed = false, testID, style }: NewCategoryOptionProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel='New category'
      onPress={onPress}
      style={({ pressed }) => [styles.option(pressed || showPressed), style]}
    >
      <View style={styles.tile}>
        <Icon
          icon={Plus}
          color='brandLink'
          size={NEW_CATEGORY_OPTION_ICON_SIZE}
        />
      </View>
      <Text
        variant='meta'
        weight='semibold'
        align='center'
        style={styles.label}
      >
        New
      </Text>
    </Pressable>
  )
}
