import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ADD_RECEIPT, addReceiptLabel } from '@/utils/receipt/receipt-words'
import { Paperclip, Plus } from 'lucide-react-native'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { ROW_ICON_SIZE, styles, TILE_ICON_SIZE, type AddReceiptTileSize } from './add-receipt.styles'

interface AddReceiptProps {
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

export interface AddReceiptRowProps extends AddReceiptProps {
  /** "Optional" in place of the plus, on New expense (96). */
  optional?: boolean
}

/** The place for the first receipt (86): one dashed row. */
export function AddReceiptRow({ onPress, optional = false, showPressed = false, testID, style }: AddReceiptRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={optional ? `${ADD_RECEIPT}, optional` : ADD_RECEIPT}
      onPress={onPress}
      style={({ pressed }) => [styles.row(pressed || showPressed), style]}
    >
      {({ pressed }) => (
        <>
          <Icon
            icon={Paperclip}
            color='brandLink'
            size={ROW_ICON_SIZE}
          />
          <Text
            weight='medium'
            tone='brand'
            style={styles.rowText}
          >
            {ADD_RECEIPT}
          </Text>
          {optional ? (
            <Text
              variant='meta'
              // textSubtle is too faint on the pressed fill (#161).
              tone={pressed || showPressed ? 'muted' : 'subtle'}
            >
              Optional
            </Text>
          ) : (
            <Icon
              icon={Plus}
              color='brandLink'
              size={ROW_ICON_SIZE}
            />
          )}
        </>
      )}
    </Pressable>
  )
}

export interface AddReceiptTileProps extends AddReceiptProps {
  /** As large as the previews before it: card or square. */
  size: AddReceiptTileSize
  /** How many more fit. TalkBack says it. */
  room: number
}

/** The place for the next receipt, after the previews (88, 97). */
export function AddReceiptTile({ onPress, size, room, showPressed = false, testID, style }: AddReceiptTileProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={addReceiptLabel(room)}
      onPress={onPress}
      style={({ pressed }) => [styles.tile(size, pressed || showPressed), style]}
    >
      <Icon
        icon={Plus}
        color='brandLink'
        size={TILE_ICON_SIZE}
      />
      <Text
        variant='meta'
        weight='medium'
        tone='brand'
        numberOfLines={1}
      >
        Add
      </Text>
    </Pressable>
  )
}
