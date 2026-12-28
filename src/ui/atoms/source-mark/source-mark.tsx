import { SOURCES, type SourceKey } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { SOURCE_MARK_ICON_SIZE, styles } from './source-mark.styles'

export interface SourceMarkProps {
  /** Where the expense came from: sms, manual, statement or screenshot. */
  source: SourceKey
  /**
   * The text beside the icon. Defaults to the source's name ("Read from SMS"). An expense row passes
   * its date instead; TalkBack then reads the source's name before it.
   */
  label?: string
  /** How many lines the text may take. Defaults to 1, as in a list. */
  lines?: number
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/** Where an expense came from: the source's icon and a short label. */
export function SourceMark({ source, label, lines = 1, testID, style }: SourceMarkProps) {
  const { icon, label: sourceLabel } = SOURCES[source]
  const text = label ?? sourceLabel
  // With a label of its own, the icon is the only thing that says the source: read it out first.
  const a11y = label !== undefined ? { accessible: true, accessibilityLabel: `${sourceLabel}, ${label}` } : {}

  return (
    <View
      {...a11y}
      testID={testID}
      style={[styles.mark, style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        size={SOURCE_MARK_ICON_SIZE}
        color='iconSubtle'
      />
      <Text
        variant='meta'
        tone='subtle'
        numberOfLines={lines}
        style={styles.label}
      >
        {text}
      </Text>
    </View>
  )
}
