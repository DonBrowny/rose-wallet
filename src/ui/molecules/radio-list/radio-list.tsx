import { Divider } from '@/ui/atoms/divider/divider'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { Fragment } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './radio-list.styles'

export interface RadioOption<T extends string> {
  value: T
  label: string
  /** A second line: "Built in", "Your copy · replaces the built-in one". */
  detail?: string
}

export interface RadioListProps<T extends string> {
  options: RadioOption<T>[]
  /** The chosen option, or null for none. */
  value: T | null
  onChange: (value: T) => void
  /** What the options choose, read by TalkBack: "Template". */
  accessibilityLabel: string
  /** Each option gets `${testID}-${value}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** One choice out of a few, as rows in a card with a radio button each (33). */
export function RadioList<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
  style,
}: RadioListProps<T>) {
  return (
    <Surface
      testID={testID}
      accessibilityRole='radiogroup'
      accessibilityLabel={accessibilityLabel}
      style={[styles.list, style]}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <Fragment key={option.value}>
            {index > 0 ? <Divider /> : null}
            <Pressable
              testID={testID ? `${testID}-${option.value}` : undefined}
              accessibilityRole='radio'
              accessibilityState={{ checked: selected }}
              accessibilityLabel={option.detail ? `${option.label}, ${option.detail}` : option.label}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => styles.row(selected, pressed)}
            >
              <View style={styles.radio(selected)}>{selected ? <View style={styles.dot} /> : null}</View>
              <View style={styles.text}>
                <Text weight='medium'>{option.label}</Text>
                {option.detail ? (
                  <Text
                    variant='meta'
                    tone='subtle'
                    style={styles.detail}
                  >
                    {option.detail}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          </Fragment>
        )
      })}
    </Surface>
  )
}
