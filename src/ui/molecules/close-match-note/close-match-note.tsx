import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { CornerDownRight, Info } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  CLOSE_MATCH_ICON_SIZE,
  CLOSE_MATCH_USE_HIT_SLOP,
  CLOSE_MATCH_USE_ICON_SIZE,
  styles,
} from './close-match-note.styles'

/** The room a scroll view keeps between a focused name field and the keyboard: this note fits under the field. */
export const KEYBOARD_ROOM = 96

export interface CloseMatchNoteProps {
  /** The existing category's name: "Groceries". */
  name: string
  /** "Use Groceries": chooses the existing category instead of making a new one. */
  onUse: () => void
  /** The button gets `${testID}-use`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** Under a new category's name, while a category with nearly that name exists (67): "Groceries already exists." */
export function CloseMatchNote({ name, onUse, testID, style }: CloseMatchNoteProps) {
  return (
    <View
      testID={testID}
      accessibilityLiveRegion='polite'
      style={[styles.note, style]}
    >
      <Icon
        icon={Info}
        color='iconSubtle'
        size={CLOSE_MATCH_ICON_SIZE}
      />
      <Text
        variant='meta'
        tone='muted'
        style={styles.text}
      >
        {`${name} already exists.`}
      </Text>
      <Pressable
        testID={testID ? `${testID}-use` : undefined}
        accessibilityRole='button'
        accessibilityLabel={`Use ${name}`}
        hitSlop={CLOSE_MATCH_USE_HIT_SLOP}
        onPress={onUse}
        style={({ pressed }) => styles.use(pressed)}
      >
        <Icon
          icon={CornerDownRight}
          color='brandOnSelected'
          size={CLOSE_MATCH_USE_ICON_SIZE}
        />
        <Text
          variant='meta'
          weight='medium'
          numberOfLines={1}
          style={styles.useLabel}
        >
          {`Use ${name}`}
        </Text>
      </Pressable>
    </View>
  )
}
