import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { CircleCheck } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_ADDED_ICON_SIZE, styles } from './category-added-note.styles'

export interface CategoryAddedNoteProps {
  /** The new category's name: "Pets". */
  name: string
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** The line after a category is made from a picker (68). */
export function CategoryAddedNote({ name, testID, style }: CategoryAddedNoteProps) {
  return (
    <View
      testID={testID}
      accessibilityLiveRegion='polite'
      style={[styles.note, style]}
    >
      <Icon
        icon={CircleCheck}
        color='positive'
        size={CATEGORY_ADDED_ICON_SIZE}
      />
      <Text
        variant='meta'
        tone='muted'
        paragraph
        style={styles.text}
      >
        {`${name} added. Change its icon or colour any time in Settings › Categories.`}
      </Text>
    </View>
  )
}
