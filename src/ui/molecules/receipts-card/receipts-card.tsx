import type { ReceiptPreview } from '@/types/receipt'
import { ReceiptThumb } from '@/ui/atoms/receipt-thumb/receipt-thumb'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { AddReceiptRow, AddReceiptTile } from '@/ui/molecules/add-receipt/add-receipt'
import { ReceiptsLabel } from '@/ui/molecules/receipts-label/receipts-label'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { keepingReceiptsLabel, receiptPreviewLabel, RECEIPTS_FULL, RECEIPTS_KEPT } from '@/utils/receipt/receipt-words'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './receipts-card.styles'

export interface ReceiptsCardProps {
  /** The receipts that are kept, in the order they were added. */
  receipts: ReceiptPreview[]
  /** How many more are being stored. Each has its place already. */
  adding?: number
  /** Opens the sheet with the two ways to add one. */
  onAdd: () => void
  /** Opens the receipt with this id. */
  onOpen: (id: number) => void
  /** The place to add gets `${testID}-add`, a preview `${testID}-${id}`, the ones being stored `${testID}-adding`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * The receipts of an expense (86, 88 to 90): a dashed row while there are none, then a card with one small picture of
 * each, in one row of five places, and the place to add the next.
 */
export function ReceiptsCard({ receipts, adding = 0, onAdd, onOpen, testID = 'receipts', style }: ReceiptsCardProps) {
  if (receipts.length + adding === 0) {
    return (
      <AddReceiptRow
        testID={`${testID}-add`}
        onPress={onAdd}
        style={style}
      />
    )
  }

  const total = receipts.length
  const waiting = Math.min(adding, MAX_RECEIPTS - total)
  const room = MAX_RECEIPTS - total - waiting

  return (
    <Surface
      testID={testID}
      style={[styles.card, style]}
    >
      <ReceiptsLabel count={total} />
      <View style={styles.previews}>
        {receipts.map(({ id, kind, image }, index) => (
          <Pressable
            key={id}
            testID={`${testID}-${id}`}
            accessibilityRole='button'
            accessibilityLabel={receiptPreviewLabel(kind, { index, total })}
            accessibilityHint='Opens it'
            onPress={() => onOpen(id)}
            style={({ pressed }) => styles.place(pressed)}
          >
            <ReceiptThumb
              kind={kind}
              image={image}
              size='card'
            />
          </Pressable>
        ))}
        {Array.from({ length: waiting }, (_, index) => (
          // TalkBack stops on the first one, which speaks for all of them.
          <View
            key={`adding-${index}`}
            testID={index === 0 ? `${testID}-adding` : undefined}
            accessible={index === 0}
            accessibilityLabel={index === 0 ? keepingReceiptsLabel(waiting) : undefined}
            accessibilityState={index === 0 ? { busy: true } : undefined}
            style={styles.place(false)}
          >
            <ReceiptThumb
              kind='photo'
              image={null}
              size='card'
            />
          </View>
        ))}
        {room > 0 ? (
          <View style={styles.place(false)}>
            <AddReceiptTile
              testID={`${testID}-add`}
              size='card'
              room={room}
              onPress={onAdd}
            />
          </View>
        ) : null}
        {/* The places after it keep the previews at a fifth of the row. */}
        {Array.from({ length: room - 1 }, (_, index) => (
          <View
            key={`free-${index}`}
            style={styles.place(false)}
          />
        ))}
      </View>
      <Text
        testID={`${testID}-kept`}
        variant='meta'
        tone='subtle'
        style={styles.kept}
      >
        {room > 0 ? RECEIPTS_KEPT : RECEIPTS_FULL}
      </Text>
    </Surface>
  )
}
