import type { MerchantAnswer, MerchantLikeness } from '@/types/review-spend'
import { Button } from '@/ui/atoms/button/button'
import { SameMerchantRow } from '@/ui/molecules/same-merchant-row/same-merchant-row'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './merchant-question.styles'

export interface MerchantQuestionProps extends MerchantLikeness {
  onAnswer: (answer: MerchantAnswer) => void
  /** The buttons get `${testID}-no`, `${testID}-yes` and, once it is the same, `${testID}-change`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Asks whether the merchant of a spend under review is the one Rose knows. After Yes it says so, and Change asks
 * again; after No there is nothing left to ask.
 */
export function MerchantQuestion({ name, confirmed, onAnswer, testID, style }: MerchantQuestionProps) {
  const answer = (label: string, value: MerchantAnswer, accessibilityLabel: string) => (
    <Button
      testID={testID && `${testID}-${label.toLowerCase()}`}
      label={label}
      kind='secondary'
      size='sm'
      accessibilityLabel={accessibilityLabel}
      onPress={() => onAnswer(value)}
    />
  )

  return (
    <SameMerchantRow
      testID={testID}
      name={name}
      confirmed={confirmed}
      style={style}
    >
      {confirmed ? (
        answer('Change', 'unsure', `Change, same as ${name}`)
      ) : (
        <View style={styles.answers}>
          {answer('No', 'different', `No, not ${name}`)}
          {answer('Yes', 'same', `Yes, same as ${name}`)}
        </View>
      )}
    </SameMerchantRow>
  )
}
