import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { SHEET_OPTION_CHEVRON_SIZE, SHEET_OPTION_ICON_SIZE, styles } from './sheet-option.styles'

export interface SheetOptionProps {
  /** A Lucide icon, drawn in brandLink on a surfaceSelected tile. */
  icon: LucideIcon
  title: string
  /** One line under the title, in textMuted. */
  description?: string
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  testID?: string
}

/**
 * One choice in a bottom sheet: an icon tile, a title, a line of description and a chevron, on a card
 * with a lineStrong edge (Type it in, Scan messages, Import a statement). Options sit in a column 8 apart.
 */
export function SheetOption({ icon, title, description, onPress, showPressed = false, testID }: SheetOptionProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={description ? `${title}, ${description}` : title}
      onPress={onPress}
      style={({ pressed }) => styles.row(pressed || showPressed)}
    >
      <View style={styles.tile}>
        <Icon
          icon={icon}
          color='brandLink'
          size={SHEET_OPTION_ICON_SIZE}
        />
      </View>
      <View style={styles.text}>
        <Text
          variant='title'
          numberOfLines={1}
        >
          {title}
        </Text>
        {description ? (
          <Text
            variant='meta'
            tone='muted'
            // One line on the screens; on a narrow phone it wraps to a second rather than lose its end.
            numberOfLines={2}
            style={styles.description}
          >
            {description}
          </Text>
        ) : null}
      </View>
      <Icon
        icon={ChevronRight}
        color='iconSubtle'
        size={SHEET_OPTION_CHEVRON_SIZE}
      />
    </Pressable>
  )
}
