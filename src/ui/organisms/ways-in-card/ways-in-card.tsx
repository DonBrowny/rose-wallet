import { SOURCES } from '@/theme/expense-tokens'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { SettingsRow } from '@/ui/molecules/settings-row/settings-row'
import { FileUp } from 'lucide-react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { styles } from './ways-in-card.styles'

export interface WaysInCardProps {
  onScanMessages: () => void
  onTypeExpense: () => void
  onImportStatement: () => void
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** What Home shows before the first expense (23-Home-empty): the three ways to add one. */
export function WaysInCard({ onScanMessages, onTypeExpense, onImportStatement, testID, style }: WaysInCardProps) {
  return (
    <Surface
      testID={testID}
      style={[styles.card, style]}
    >
      <Text
        variant='headingSm'
        accessibilityRole='header'
      >
        No expenses yet
      </Text>
      <Text
        variant='caption'
        tone='muted'
        paragraph
        style={styles.text}
      >
        Spending shows up here as soon as Rose has some. Three ways in:
      </Text>
      <SettingsRow
        icon={SOURCES.sms.icon}
        title='Scan your bank SMS'
        subtitle='Read on this phone, only when you ask'
        divider
        onPress={onScanMessages}
        style={styles.row}
      />
      <SettingsRow
        icon={SOURCES.manual.icon}
        title='Type one in'
        subtitle='Cash, splits, anything the bank misses'
        divider
        onPress={onTypeExpense}
        style={styles.row}
      />
      <SettingsRow
        icon={FileUp}
        title='Import a statement'
        subtitle='Excel or CSV from your bank'
        onPress={onImportStatement}
        style={styles.row}
      />
    </Surface>
  )
}
