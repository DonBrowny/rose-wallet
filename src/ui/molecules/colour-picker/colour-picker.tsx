import { rowsOf } from '@/utils/array/rows-of'
import { COLOR_SLOT_COUNT } from '@/utils/category/next-color-slot'
import { Pressable, View } from 'react-native'
import { COLOUR_PICKER_COLUMNS, styles } from './colour-picker.styles'

export interface ColourPickerProps {
  /** The chosen slot, 0 to 9 (theme.categories). */
  value: number
  onChange: (slot: number) => void
  /** Draws this slot pressed without a touch: for the gallery. */
  showPressed?: number
  /** Each slot gets `${testID}-${slot}`, its ring `${testID}-${slot}-ring`. */
  testID?: string
}

const SLOTS = Array.from({ length: COLOR_SLOT_COUNT }, (_, slot) => slot)

/** The colour of a category, on Edit category (73): the ten colour slots. */
export function ColourPicker({ value, onChange, showPressed, testID }: ColourPickerProps) {
  return (
    <View
      accessibilityRole='radiogroup'
      accessibilityLabel='Colour'
      style={styles.grid}
    >
      {rowsOf(SLOTS, COLOUR_PICKER_COLUMNS).map((row) => (
        <View
          key={row[0]}
          style={styles.row}
        >
          {row.map((slot) => (
            <Pressable
              key={slot}
              testID={testID ? `${testID}-${slot}` : undefined}
              accessibilityRole='radio'
              accessibilityLabel={`Colour ${slot + 1}`}
              accessibilityState={{ checked: slot === value }}
              onPress={() => onChange(slot)}
              style={({ pressed }) => styles.swatch(slot, pressed || showPressed === slot)}
            >
              <View style={styles.dot(slot)} />
              {slot === value ? (
                <View
                  testID={testID ? `${testID}-${slot}-ring` : undefined}
                  style={styles.ring}
                />
              ) : null}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  )
}
