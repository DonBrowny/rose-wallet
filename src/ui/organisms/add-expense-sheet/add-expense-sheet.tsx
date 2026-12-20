import { SOURCES } from '@/theme/expense-tokens'
import { SheetOption } from '@/ui/molecules/sheet-option/sheet-option'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { View } from 'react-native'
import { styles } from './add-expense-sheet.styles'

export interface AddExpenseSheetProps {
  visible: boolean
  onClose: () => void
  onScanMessages: () => void
  onImportStatement: () => void
}

/** The ways to add an expense (05-Home-add-sheet). "Type it in" comes with #109. */
export function AddExpenseSheet({ visible, onClose, onScanMessages, onImportStatement }: AddExpenseSheetProps) {
  return (
    <BottomSheet
      testID='add-expense-sheet'
      visible={visible}
      onClose={onClose}
      label='Add an expense'
    >
      <View style={styles.options}>
        <SheetOption
          icon={SOURCES.sms.icon}
          title='Scan messages'
          description='Bank alerts, read on this phone'
          onPress={onScanMessages}
        />
        <SheetOption
          icon={SOURCES.statement.icon}
          title='Import a statement'
          description='Excel or CSV, read on this phone'
          onPress={onImportStatement}
        />
      </View>
    </BottomSheet>
  )
}
