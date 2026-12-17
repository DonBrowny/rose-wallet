import { Text } from '@/ui/atoms/text/text'
import { View } from 'react-native'
import { styles, type BadgeTone } from './badge.styles'

export interface BadgeProps {
  label: string
  /** Defaults to neutral: no fill and a lineStrong edge. */
  tone?: BadgeTone
  testID?: string
}

/** A short count or state beside a title or in a settings row: "3 to review", "Over budget", "Draft". */
export function Badge({ label, tone = 'neutral', testID }: BadgeProps) {
  return (
    <View
      testID={testID}
      style={styles.badge(tone)}
    >
      <Text
        variant='meta'
        tabular
        numberOfLines={1}
        style={styles.label(tone)}
      >
        {label}
      </Text>
    </View>
  )
}
