import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './category-choice-row.styles'

export interface CategoryChoiceRowProps {
  /** The category's name. A long one takes the lines it needs. */
  name: string
  look: CategoryLook
  /** Why Rose chose it: "Your usual for this merchant". */
  reason?: string
  /** Opens the categories. */
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The tile gets `${testID}-tile`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** The category Rose chose for an expense, with "Change" (76, 80). The whole row is the button. */
export function CategoryChoiceRow({
  name,
  look,
  reason,
  onPress,
  showPressed = false,
  testID,
  style,
}: CategoryChoiceRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={['Category', name, reason].filter(Boolean).join(', ')}
      accessibilityHint='Changes the category'
      onPress={onPress}
      style={({ pressed }) => [styles.row(pressed || showPressed), style]}
    >
      <CategoryTile
        testID={testID ? `${testID}-tile` : undefined}
        look={look}
      />
      <View style={styles.text}>
        <Text variant='title'>{name}</Text>
        {reason ? (
          <Text
            variant='meta'
            tone='subtle'
          >
            {reason}
          </Text>
        ) : null}
      </View>
      <Text
        variant='caption'
        weight='medium'
        tone='brand'
      >
        Change
      </Text>
    </Pressable>
  )
}
