import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { receiptCountOf } from '@/utils/receipt/receipt-words'
import { Paperclip } from 'lucide-react-native'
import { View } from 'react-native'
import { LABEL_ICON_SIZE, styles } from './receipts-label.styles'

export interface ReceiptsLabelProps {
  /** How many are kept. */
  count: number
  testID?: string
}

/** The line over the previews (88, 97): "Receipts", and how many of the five there are. TalkBack reads it as one heading. */
export function ReceiptsLabel({ count, testID }: ReceiptsLabelProps) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole='header'
      accessibilityLabel={`Receipts, ${receiptCountOf(count)}`}
      style={styles.row}
    >
      <Icon
        icon={Paperclip}
        color='brandLink'
        size={LABEL_ICON_SIZE}
      />
      <Text
        variant='label'
        tone='subtle'
        style={styles.title}
      >
        Receipts
      </Text>
      <Text
        variant='meta'
        tone='subtle'
        tabular
      >
        {receiptCountOf(count)}
      </Text>
    </View>
  )
}
