import type { ReceiptPreview } from '@/types/receipt'
import { Icon } from '@/ui/atoms/icon/icon'
import { ReceiptThumb } from '@/ui/atoms/receipt-thumb/receipt-thumb'
import { AddReceiptRow, AddReceiptTile } from '@/ui/molecules/add-receipt/add-receipt'
import { ReceiptsLabel } from '@/ui/molecules/receipts-label/receipts-label'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { keepingReceiptsLabel, receiptPreviewLabel } from '@/utils/receipt/receipt-words'
import { X } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { CROSS_ICON_SIZE, CROSS_STROKE_WIDTH, styles } from './receipt-drafts.styles'

export interface ReceiptDraftsProps {
  /** The receipts that are saved with the expense, in the order they were added. */
  receipts: ReceiptPreview[]
  /** How many more are being made ready. Each has its place already. */
  adding?: number
  /** Opens the sheet with the two ways to add one. */
  onAdd: () => void
  /** The cross on a preview: takes it off at once. The caller shows RECEIPT_TAKEN_OFF with Undo. */
  onTakeOff: (id: number) => void
  /** The place to add gets `${testID}-add`, a preview `${testID}-${id}`, its cross `${testID}-${id}-off`. */
  testID?: string
}

/** The receipts of an expense that is not saved yet (96, 97): the dashed row, then square previews with a cross each. */
export function ReceiptDrafts({ receipts, adding = 0, onAdd, onTakeOff, testID = 'receipts' }: ReceiptDraftsProps) {
  if (receipts.length + adding === 0) {
    return (
      <AddReceiptRow
        testID={`${testID}-add`}
        optional
        onPress={onAdd}
      />
    )
  }

  const total = receipts.length
  const waiting = Math.min(adding, MAX_RECEIPTS - total)
  const room = MAX_RECEIPTS - total - waiting

  return (
    <View testID={testID}>
      <ReceiptsLabel count={total} />
      <View style={styles.previews}>
        {receipts.map(({ id, kind, image }, index) => (
          <View key={id}>
            <View
              testID={`${testID}-${id}`}
              accessible
              accessibilityRole='image'
              accessibilityLabel={receiptPreviewLabel(kind, { index, total })}
            >
              <ReceiptThumb
                kind={kind}
                image={image}
                size='square'
              />
            </View>
            <Pressable
              testID={`${testID}-${id}-off`}
              accessibilityRole='button'
              accessibilityLabel={`Take off receipt ${index + 1}`}
              onPress={() => onTakeOff(id)}
              style={styles.cross}
            >
              {({ pressed }) => (
                <View style={styles.disc(pressed)}>
                  <Icon
                    icon={X}
                    color='bgScreen'
                    size={CROSS_ICON_SIZE}
                    strokeWidth={CROSS_STROKE_WIDTH}
                  />
                </View>
              )}
            </Pressable>
          </View>
        ))}
        {Array.from({ length: waiting }, (_, index) => (
          // TalkBack stops on the first one, which speaks for all of them.
          <View
            key={`adding-${index}`}
            testID={index === 0 ? `${testID}-adding` : undefined}
            accessible={index === 0}
            accessibilityLabel={index === 0 ? keepingReceiptsLabel(waiting) : undefined}
            accessibilityState={index === 0 ? { busy: true } : undefined}
          >
            <ReceiptThumb
              kind='photo'
              image={null}
              size='square'
            />
          </View>
        ))}
        {room > 0 ? (
          <AddReceiptTile
            testID={`${testID}-add`}
            size='square'
            room={room}
            onPress={onAdd}
          />
        ) : null}
      </View>
    </View>
  )
}
