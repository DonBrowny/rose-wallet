import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { CircleCheck, CircleDashed } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { ITEM_ICON_SIZE, styles } from './needs-checklist.styles'

export interface NeedsChecklistItem {
  key: string
  label: string
  /** The column that does it, or what is still needed. */
  detail: string
  done: boolean
}

export interface NeedsChecklistProps {
  items: NeedsChecklistItem[]
  /** Small capitals above the items. */
  title?: string
  /** The card; each row gets `${testID}-${key}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * What Rose still needs before it can go on (42 to 46): one row per item, ticked in positive when it is done and
 * a dashed ring when it is not, with the column that does it or what is missing.
 */
export function NeedsChecklist({ items, title = 'Rose needs', testID, style }: NeedsChecklistProps) {
  return (
    <View
      testID={testID}
      style={[styles.card, style]}
    >
      <Text
        variant='label'
        tone='subtle'
        accessibilityRole='header'
      >
        {title}
      </Text>
      {items.map((item) => (
        <View
          key={item.key}
          testID={testID ? `${testID}-${item.key}` : undefined}
          accessible
          accessibilityLabel={`${item.label}, ${item.done ? 'done' : 'not done'}, ${item.detail}`}
          style={styles.row}
        >
          <Icon
            icon={item.done ? CircleCheck : CircleDashed}
            color={item.done ? 'positive' : 'lineStrong'}
            size={ITEM_ICON_SIZE}
            strokeWidth={item.done ? 2 : 1.5}
          />
          <Text
            variant='caption'
            weight='medium'
          >
            {item.label}
          </Text>
          <Text
            variant='meta'
            tone='subtle'
            numberOfLines={1}
            style={styles.detail}
          >
            {item.detail}
          </Text>
        </View>
      ))}
    </View>
  )
}
