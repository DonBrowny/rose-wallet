import { Divider } from '@/ui/atoms/divider/divider'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { Fragment } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './key-value-list.styles'

export interface KeyValueItem {
  /** What the value is: "Category", "Account". */
  label: string
  /** "Food & dining", "HDFC · XX4412". A long value wraps on the right. */
  value: string
}

export interface KeyValueListProps {
  items: KeyValueItem[]
  /** Each row gets `${testID}-${index}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Facts about one thing, a key and a value to a row, in a card: the details of an expense. TalkBack
 * reads each row as one item, "Category, Food & dining".
 */
export function KeyValueList({ items, testID, style }: KeyValueListProps) {
  return (
    <Surface
      testID={testID}
      style={style}
    >
      {items.map(({ label, value }, index) => (
        <Fragment key={`${label}-${index}`}>
          {index > 0 ? <Divider /> : null}
          <View
            testID={testID ? `${testID}-${index}` : undefined}
            accessible
            accessibilityLabel={`${label}, ${value}`}
            style={styles.row}
          >
            <Text
              variant='caption'
              tone='subtle'
              style={styles.key}
            >
              {label}
            </Text>
            <Text
              tone='secondary'
              align='right'
              style={styles.value}
            >
              {value}
            </Text>
          </View>
        </Fragment>
      ))}
    </Surface>
  )
}
