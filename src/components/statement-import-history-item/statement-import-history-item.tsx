import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import type { StatementImport } from '@/db/schema'
import { formatDateRange } from '@/utils/date/format-date-range'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatMaskedAccount } from '@/utils/formatter/format-masked-account'
import { View } from 'react-native'
import { styles } from './statement-import-history-item.styles'

interface StatementImportHistoryItemProps {
  record: StatementImport
  isUndoing: boolean
  onUndo: () => void
}

export function StatementImportHistoryItem({ record, isUndoing, onUndo }: StatementImportHistoryItemProps) {
  const account = formatMaskedAccount(record.account)

  return (
    <Card
      style={styles.card}
      testID={`statement-import-${record.id}`}
    >
      <View style={styles.title}>
        <Text
          variant='pMdBold'
          numberOfLines={1}
        >
          {record.templateName}
          {account ? ` ${account}` : ''}
        </Text>
        <Text
          variant='pSm'
          color='muted'
          numberOfLines={1}
        >
          {record.fileName}
        </Text>
      </View>
      <Text variant='pSm'>{formatDateRange(record.periodStart, record.periodEnd)}</Text>
      <Text
        variant='pSm'
        color='muted'
      >
        {record.insertedCount} added, {record.duplicateCount} already in Rose · imported{' '}
        {formatDayMonthYear(record.importedAt)}
      </Text>
      <Button
        title='Undo import'
        type='outline'
        isLoading={isUndoing}
        onPress={onUndo}
      />
    </Card>
  )
}
