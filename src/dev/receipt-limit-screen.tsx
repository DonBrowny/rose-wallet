// Dev only: a file of 50 MB is too much for a flow, so .maestro/screens/receipts-refused.yaml lowers the limit. What Rose
// says still names 50 MB.
import { setMaxReceiptBytes } from '@/services/receipts/add-receipts'
import { Text } from '@/ui/atoms/text/text'
import { useEffect } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

export function ReceiptLimitScreen({ megabytes }: { megabytes: number }) {
  useEffect(() => setMaxReceiptBytes(megabytes * 1024 * 1024), [megabytes])

  return (
    <View style={styles.ground}>
      <Text testID='receipt-limit'>{`A receipt may have ${megabytes} MB`}</Text>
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
