// Dev only: a file of 50 MB is too much for a flow, so .maestro/screens/receipts-refused.yaml lowers the limit. What Rose
// says still names 50 MB. The emulator has no cloud app either, so a file of a new expense can be made to arrive late.
import { setMaxReceiptBytes, setReceiptDelay } from '@/services/receipts/add-receipts'
import { Text } from '@/ui/atoms/text/text'
import { useEffect } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

interface ReceiptLimitScreenProps {
  megabytes: number
  /** How many seconds each file of a new expense takes to arrive. */
  wait: number
}

export function ReceiptLimitScreen({ megabytes, wait }: ReceiptLimitScreenProps) {
  useEffect(() => setMaxReceiptBytes(megabytes * 1024 * 1024), [megabytes])
  useEffect(() => setReceiptDelay(wait * 1000), [wait])

  return (
    <View style={styles.ground}>
      <Text testID='receipt-limit'>{`A receipt may have ${megabytes} MB`}</Text>
      <Text testID='receipt-wait'>{`On New expense it arrives after ${wait} s`}</Text>
    </View>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  ground: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
