import { Divider } from '@/ui/atoms/divider/divider'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { Fragment } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type CountTone } from './count-list.styles'

export interface CountRow {
  label: string
  value: number
  /** brand: what is added. neutral: what is skipped. warning: what needs a look. */
  tone: CountTone
}

export interface CountListProps {
  rows: CountRow[]
  /** Each row gets `${testID}-${index}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** Counts of an import, a row each with a coloured dot and the number in display type (20, 34, 38). */
export function CountList({ rows, testID, style }: CountListProps) {
  return (
    <Surface
      testID={testID}
      style={[styles.list, style]}
    >
      {rows.map(({ label, value, tone }, index) => (
        <Fragment key={label}>
          {index > 0 ? <Divider /> : null}
          <View
            testID={testID ? `${testID}-${index}` : undefined}
            accessible
            accessibilityLabel={`${label}, ${value}`}
            style={styles.row}
          >
            <View style={styles.dot(tone)} />
            <Text style={styles.label}>{label}</Text>
            <Text
              variant='headingSm'
              tabular
              style={styles.value(tone)}
            >
              {value.toLocaleString('en-IN')}
            </Text>
          </View>
        </Fragment>
      ))}
    </Surface>
  )
}
