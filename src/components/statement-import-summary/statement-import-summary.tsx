import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import { formatDateRange } from '@/utils/date/format-date-range'
import { formatMaskedAccount } from '@/utils/formatter/format-masked-account'
import { ScrollView, View } from 'react-native'
import { styles } from './statement-import-summary.styles'

export interface StatementImportCounts {
  /** Rows Rose does not have yet. */
  new: number
  /** Rows Rose already has, linked without asking. */
  alreadyInRose: number
  /** Possible duplicates the user is asked about. */
  toReview: number
}

interface StatementImportSummaryProps {
  fileName: string
  templateName: string
  bank: string | null
  account: string | null
  periodStart: Date | null
  periodEnd: Date | null
  counts: StatementImportCounts
  /** Transactions changed while importing: these are new numbers. */
  changed?: boolean
  onContinue: () => void
  onCancel: () => void
}

export function StatementImportSummary({
  fileName,
  templateName,
  bank,
  account,
  periodStart,
  periodEnd,
  counts,
  changed = false,
  onContinue,
  onCancel,
}: StatementImportSummaryProps) {
  const nothingNew = counts.new === 0 && counts.toReview === 0
  const details = [
    { label: 'File', value: fileName },
    { label: 'Template', value: bank && bank !== templateName ? `${templateName} (${bank})` : templateName },
    { label: 'Account', value: formatMaskedAccount(account) ?? 'Not on the statement' },
    { label: 'Period', value: formatDateRange(periodStart, periodEnd) },
  ]
  const rows = [
    { label: 'New', value: counts.new, testID: 'count-new' },
    { label: 'Already in Rose', value: counts.alreadyInRose, testID: 'count-existing' },
    { label: 'Possible duplicates to review', value: counts.toReview, testID: 'count-review' },
  ]

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant='h4'>Before importing</Text>
      {changed && (
        <Text
          variant='pSm'
          color='warning'
        >
          Transactions changed while importing, so these numbers are new. Check them and import again.
        </Text>
      )}

      <Card style={styles.card}>
        {details.map((detail) => (
          <View
            key={detail.label}
            style={styles.row}
          >
            <Text
              variant='pSm'
              color='muted'
            >
              {detail.label}
            </Text>
            <Text
              variant='pSmBold'
              style={styles.value}
              numberOfLines={1}
            >
              {detail.value}
            </Text>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        {rows.map((row) => (
          <View
            key={row.label}
            style={styles.row}
          >
            <Text variant='pMd'>{row.label}</Text>
            <Text
              variant='aMdBold'
              testID={row.testID}
            >
              {row.value}
            </Text>
          </View>
        ))}
      </Card>

      {nothingNew && (
        <Text
          variant='pSm'
          color='muted'
        >
          Nothing new: every row of this statement is already in Rose.
        </Text>
      )}

      <View style={styles.buttons}>
        <Button
          title='Cancel'
          type='outline'
          onPress={onCancel}
          containerStyle={styles.button}
        />
        <Button
          title={counts.toReview > 0 ? 'Review' : 'Import'}
          onPress={onContinue}
          containerStyle={styles.button}
        />
      </View>
    </ScrollView>
  )
}
