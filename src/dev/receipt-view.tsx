// Dev only, see receipt.ts.
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import type { Receipt } from './receipt'

interface ReceiptViewProps {
  receipt: Receipt
  /** Draws a button under the receipt that opens Android's share drawer. Not for a picture. */
  onShare?: () => void
}

/** In BHIM. */
const SIDE_BY_SIDE = ['Transaction ID', 'Date & Time']

/** The receipt in the theme in use, on one screen: a picture of the screen has all of it. */
export function ReceiptView({ receipt, onShare }: ReceiptViewProps) {
  return (
    <View
      testID={`receipt:${receipt.app}`}
      style={styles.screen}
    >
      {receipt.heading.map((text) => (
        <Text
          key={text}
          align='center'
        >
          {text}
        </Text>
      ))}
      {receipt.amount === null ? (
        <View
          testID='receipt-smudge'
          style={styles.smudge}
        />
      ) : (
        <Text
          variant='headingMd'
          align='center'
        >
          {receipt.amount}
        </Text>
      )}
      {receipt.summary.map((text) => (
        <Text
          key={text}
          align='center'
        >
          {text}
        </Text>
      ))}
      <View style={styles.lines}>
        {receipt.lines.map(({ label, values }) => (
          <View
            key={values[0]}
            style={receipt.app === 'bhim' && SIDE_BY_SIDE.includes(label ?? '') ? styles.half : styles.full}
          >
            {label ? (
              <Text
                variant='caption'
                tone='muted'
              >
                {label}
              </Text>
            ) : null}
            {values.map((value) => (
              <Text key={value}>{value}</Text>
            ))}
          </View>
        ))}
      </View>
      {receipt.foot.map((text) => (
        <Text
          key={text}
          variant='caption'
          align='center'
        >
          {text}
        </Text>
      ))}
      {onShare ? (
        <Button
          testID='receipt-share'
          label='Share'
          onPress={onShare}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    paddingTop: rt.insets.top + theme.spacing.xl,
    paddingBottom: rt.insets.bottom + theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.bgScreen,
  },
  smudge: {
    alignSelf: 'center',
    width: 120,
    height: theme.typography.headingMd.lineHeight,
    backgroundColor: theme.colors.skeleton,
  },
  lines: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: theme.spacing.md,
    rowGap: theme.spacing.md,
  },
  half: {
    width: '50%',
  },
  full: {
    width: '100%',
  },
}))
