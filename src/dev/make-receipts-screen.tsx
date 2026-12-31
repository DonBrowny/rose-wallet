// Dev only: see make-receipts.ts.
import { Text } from '@/ui/atoms/text/text'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { expensesToGive, makeReceipts } from './make-receipts'

export function MakeReceiptsScreen({ of }: { of: string }) {
  const [told, setTold] = useState('')

  useEffect(() => {
    // In the next turn, so that Strict Mode's first effect makes none.
    const start = setTimeout(async () => {
      try {
        setTold(`Kept: ${await makeReceipts(expensesToGive(of))}`)
      } catch (error) {
        setTold(`Problem: ${(error as Error).message}`)
      }
    })
    return () => clearTimeout(start)
  }, [of])

  return (
    <View style={styles.ground}>
      <Text testID='make-receipts-told'>{told}</Text>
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
