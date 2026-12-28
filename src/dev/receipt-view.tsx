// Dev only, see receipt.ts.
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { amountShapeOf } from '@/utils/screenshot/amount-shape'
import { Text as PlainText, View } from 'react-native'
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
      ) : receipt.app === 'gpay' ? (
        <GooglePayAmount text={receipt.amount} />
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

/** Of a digit in the phone's own font, for a font size of 1. */
const DIGIT_HEIGHT = 0.72
const AMOUNT_SIZE = 56
const CELL_BLEED = 12

/**
 * Google Pay's large amount: a small, raised sign, and each character in a cell as wide as the app draws it. Rose is sure
 * of an amount only when it has that width (amount-shape.ts). googlePayAmount() in tools/receipt-images does the same.
 */
function GooglePayAmount({ text }: { text: string }) {
  const { sign, digits, mark } = amountShapeOf('gpay')!
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={styles.amount}
    >
      {[...text].map((character, index) => {
        const isSign = character === '₹'
        const digit = digits[Number(character)]
        const width = isSign ? sign : (digit ?? mark)
        const [size, raised] = isSign ? [0.67, 0.13] : digit === undefined ? [0.76, 0.015] : [1, 0]
        return (
          <PlainText
            key={index}
            allowFontScaling={false}
            style={styles.cell(width * DIGIT_HEIGHT * AMOUNT_SIZE, size * AMOUNT_SIZE, raised * AMOUNT_SIZE)}
          >
            {character}
          </PlainText>
        )
      })}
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
  amount: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'baseline',
  },
  // Wider than the cell, so that no character is cut, and the room is given back.
  cell: (width: number, fontSize: number, raised: number) => ({
    width: width + 2 * CELL_BLEED,
    marginHorizontal: -CELL_BLEED,
    fontSize,
    textAlign: 'center',
    color: theme.colors.textPrimary,
    transform: [{ translateY: -raised }],
  }),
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
