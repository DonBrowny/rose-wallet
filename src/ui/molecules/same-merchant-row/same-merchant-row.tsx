import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Check, GitMerge } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { SAME_MERCHANT_ICON_SIZE, styles } from './same-merchant-row.styles'

export interface SameMerchantRowProps {
  /** The merchant Rose knows: "Sunrise Dairy". */
  name: string
  /** The user said it is the same: the row says so instead of asking. */
  confirmed?: boolean
  /** The buttons. */
  children: ReactNode
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** "Same as Sunrise Dairy?" (37): a merchant's name looks like one Rose knows. */
export function SameMerchantRow({ name, confirmed = false, children, testID, style }: SameMerchantRowProps) {
  return (
    <View
      testID={testID}
      style={[styles.row, style]}
    >
      <Icon
        icon={confirmed ? Check : GitMerge}
        color='brandOnSelected'
        size={SAME_MERCHANT_ICON_SIZE}
      />
      <Text
        variant='caption'
        accessibilityLiveRegion='polite'
        style={styles.text}
      >
        Same as{' '}
        <Text
          variant='caption'
          weight='semibold'
          style={styles.text}
        >
          {name}
        </Text>
        {confirmed ? null : '?'}
      </Text>
      {children}
    </View>
  )
}
