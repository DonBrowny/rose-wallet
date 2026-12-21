import { KeypadKey } from '@/ui/atoms/keypad-key/keypad-key'
import type { AmountKey } from '@/utils/expense/type-amount'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './amount-keypad.styles'

const DIGIT_ROWS: AmountKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
]

export interface AmountKeypadProps {
  /** The key pressed. A long press on delete is "clear". */
  onKey: (key: AmountKey) => void
  /** Each key gets `${testID}-${key}`: `-7`, `-point`, `-delete`. */
  testID?: string
  /** Layout only. */
  style?: StyleProp<ViewStyle>
}

/** The keys an amount is typed with (11-Manual-entry). typeAmount turns them into the amount. */
export function AmountKeypad({ onKey, testID = 'keypad', style }: AmountKeypadProps) {
  function digit(key: AmountKey) {
    return (
      <KeypadKey
        key={key}
        testID={`${testID}-${key}`}
        label={key}
        onPress={() => onKey(key)}
      />
    )
  }

  return (
    <View
      testID={testID}
      style={[styles.keypad, style]}
    >
      {DIGIT_ROWS.map((row) => (
        <View
          key={row[0]}
          style={styles.row}
        >
          {row.map(digit)}
        </View>
      ))}
      <View style={styles.row}>
        <KeypadKey
          testID={`${testID}-point`}
          label='·'
          accessibilityLabel='Decimal point'
          onPress={() => onKey('.')}
        />
        {digit('0')}
        <KeypadKey
          testID={`${testID}-delete`}
          kind='delete'
          onPress={() => onKey('delete')}
          onLongPress={() => onKey('clear')}
        />
      </View>
    </View>
  )
}
