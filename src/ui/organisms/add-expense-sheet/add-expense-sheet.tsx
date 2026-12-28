import { SOURCES } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { SheetOption } from '@/ui/molecules/sheet-option/sheet-option'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { Share2 } from 'lucide-react-native'
import { View } from 'react-native'
import { styles, TIP_ICON_SIZE } from './add-expense-sheet.styles'

export interface AddExpenseSheetProps {
  visible: boolean
  onClose: () => void
  onTypeExpense: () => void
  onScanMessages: () => void
  onImportStatement: () => void
  /** How many spends from earlier scans wait for review. */
  waiting?: number
  /**
   * Tells that a payment screenshot can be shared to Rose (85). Off, and no build tells of it, until the share works
   * (#222).
   */
  showShareTip?: boolean
}

/** The ways to add an expense (05-Home-add-sheet). */
export function AddExpenseSheet({
  visible,
  onClose,
  onTypeExpense,
  onScanMessages,
  onImportStatement,
  waiting = 0,
  showShareTip = false,
}: AddExpenseSheetProps) {
  return (
    <BottomSheet
      testID='add-expense-sheet'
      visible={visible}
      onClose={onClose}
      label='Add an expense'
    >
      <View style={styles.options}>
        <SheetOption
          icon={SOURCES.manual.icon}
          title='Type it in'
          description='Cash, splits, anything the bank misses'
          onPress={onTypeExpense}
        />
        <SheetOption
          icon={SOURCES.sms.icon}
          title='Scan SMS'
          description={
            waiting > 0 ? `${waiting.toLocaleString('en-IN')} waiting for review` : 'Bank alerts, read on this phone'
          }
          onPress={onScanMessages}
        />
        <SheetOption
          icon={SOURCES.statement.icon}
          title='Import a statement'
          description='Excel or CSV, read on this phone'
          onPress={onImportStatement}
        />
      </View>
      {showShareTip ? (
        <View style={styles.tip}>
          <Icon
            icon={Share2}
            color='brandLink'
            size={TIP_ICON_SIZE}
          />
          <Text
            testID='add-expense-share-tip'
            variant='caption'
            tone='muted'
            paragraph
            style={styles.tipText}
          >
            <Text
              variant='caption'
              weight='medium'
              paragraph
            >
              Paid by UPI?
            </Text>
            {' Tap Share on the payment in your UPI app, then pick Rose Wallet.'}
          </Text>
        </View>
      ) : null}
    </BottomSheet>
  )
}
