import { ThemedSheetTextInput, ThemedTextInput, useIsInBottomSheet } from '@/ui/atoms/text-field/text-field'
import { Text } from '@/ui/atoms/text/text'
import { styles as textStyles } from '@/ui/atoms/text/text.styles'
import { cleanTypedAmount } from '@/utils/expense/type-amount'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { amountPlaceholderProps, styles } from './amount-field.styles'

export interface AmountFieldProps {
  /** The amount typed so far, "" for none, as typeAmount gives it: "1234.5". */
  value: string
  /** Called with what the keypad of New expense could type too: digits, one point and two decimals. */
  onChangeText: (value: string) => void
  /** Opens the phone's keyboard at once. */
  autoFocus?: boolean
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** A large amount typed on the phone's keyboard (80). */
export function AmountField({ value, onChangeText, autoFocus, testID, style }: AmountFieldProps) {
  const Input = useIsInBottomSheet() ? ThemedSheetTextInput : ThemedTextInput

  return (
    <View style={[styles.field, style]}>
      <View
        importantForAccessibility='no-hide-descendants'
        style={styles.sign}
      >
        <Text
          variant='headingSm'
          tone='subtle'
        >
          ₹
        </Text>
      </View>
      <Input
        testID={testID}
        value={value}
        onChangeText={(text) => onChangeText(cleanTypedAmount(text))}
        autoFocus={autoFocus}
        keyboardType='decimal-pad'
        placeholder='0'
        accessibilityLabel='Amount in rupees'
        uniProps={amountPlaceholderProps}
        style={[textStyles.text('amountLg', 'medium', 'primary', false, true), textStyles.bleed, styles.input]}
      />
    </View>
  )
}
