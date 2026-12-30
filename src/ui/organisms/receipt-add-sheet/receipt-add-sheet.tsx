import { SheetOption } from '@/ui/molecules/sheet-option/sheet-option'
import { SheetTip } from '@/ui/molecules/sheet-tip/sheet-tip'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { ADD_RECEIPT, RECEIPT_SIZE_LIMIT } from '@/utils/receipt/receipt-words'
import { Camera, FileUp, Lock } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './receipt-add-sheet.styles'

export interface ReceiptAddSheetProps {
  visible: boolean
  onClose: () => void
  onTakePhoto: () => void
  onChooseFiles: () => void
  /** False leaves "Take a photo" out: this phone has no camera app. */
  hasCamera?: boolean
}

/** The two ways to add a receipt (87), on an expense and on a new one. */
export function ReceiptAddSheet({
  visible,
  onClose,
  onTakePhoto,
  onChooseFiles,
  hasCamera = true,
}: ReceiptAddSheetProps) {
  return (
    <BottomSheet
      testID='receipt-add-sheet'
      visible={visible}
      onClose={onClose}
      label={ADD_RECEIPT}
      labelEnd={RECEIPT_SIZE_LIMIT}
    >
      <View style={styles.options}>
        {hasCamera ? (
          <SheetOption
            testID='receipt-take-photo'
            icon={Camera}
            title='Take a photo'
            onPress={onTakePhoto}
          />
        ) : null}
        <SheetOption
          testID='receipt-choose-files'
          icon={FileUp}
          title='Choose files'
          onPress={onChooseFiles}
        />
      </View>
      <SheetTip
        testID='receipt-add-tip'
        icon={Lock}
        lead='Stays on this phone.'
        text='Rose sees only what you pick, and keeps it encrypted with the expense.'
      />
    </BottomSheet>
  )
}
