import { CategoryTile, type CategoryTileProps } from '@/ui/atoms/category-tile/category-tile'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { View } from 'react-native'
import { styles } from './category-heading.styles'

export interface CategoryHeadingProps {
  category: { name: string; look: CategoryLook }
  size?: CategoryTileProps['size']
  /** The name gets `${testID}-name`. */
  testID?: string
}

/** What a spend is filed under when it is added: the category's tile with its name, at the top of a card to review. */
export function CategoryHeading({ category, size, testID }: CategoryHeadingProps) {
  return (
    <View
      testID={testID}
      style={styles.row}
    >
      <CategoryTile
        look={category.look}
        size={size}
      />
      <Text
        testID={testID && `${testID}-name`}
        tone='muted'
        numberOfLines={2}
        style={styles.name}
      >
        {category.name}
      </Text>
    </View>
  )
}
