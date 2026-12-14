import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Input } from '@/components/ui/input/input'
import { Text } from '@/components/ui/text/text'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { dryRunTemplate, savableTemplate } from '@/utils/statement-template-builder/dry-run-template'
import type {
  TemplateBuilderAction,
  TemplateBuilderState,
} from '@/utils/statement-template-builder/template-builder-state'
import type { StatementTemplate, StatementWarning } from '@/utils/statement/types'
import { useMemo, useState, type Dispatch } from 'react'
import { ScrollView, View } from 'react-native'
import { styles } from './template-builder.styles'

const ROWS_PREVIEWED = 5

interface SaveStepProps {
  state: TemplateBuilderState
  dispatch: Dispatch<TemplateBuilderAction>
  saveLabel: string
  onSave: (template: StatementTemplate) => Promise<void>
}

/** The parse warnings, one line per kind, in words for the user. */
function warningLines(warnings: StatementWarning[]): string[] {
  const count = (code: StatementWarning['code']) => warnings.filter((warning) => warning.code === code).length
  const lines: string[] = []
  const unreadable = count('unreadable-amount')
  if (unreadable > 0) {
    lines.push(
      `${unreadable} ${unreadable === 1 ? 'row has an amount' : 'rows have amounts'} Rose can't read; they are skipped. Check the debit and credit markers.`
    )
  }
  const ambiguous = count('ambiguous-amount')
  if (ambiguous > 0) {
    lines.push(`${ambiguous} ${ambiguous === 1 ? 'row has' : 'rows have'} both a debit and a credit; they are skipped.`)
  }
  if (count('rows-after-footer') > 0) {
    lines.push('Rows that look like transactions come after the end of the table; they are not read.')
  }
  return lines
}

export function SaveStep({ state, dispatch, saveLabel, onSave }: SaveStepProps) {
  const [isSaving, setIsSaving] = useState(false)
  const { rows, base, headerRowIndex, roles, chosenDateFormat, crMarker, drMarker } = state
  // Typing the name or bank does not parse the statement again
  const dryRun = useMemo(
    () =>
      dryRunTemplate({
        rows,
        base,
        headerRowIndex,
        roles,
        chosenDateFormat,
        crMarker,
        drMarker,
        step: 'save',
        name: '',
        bank: '',
      }),
    [rows, base, headerRowIndex, roles, chosenDateFormat, crMarker, drMarker]
  )
  const template = savableTemplate(state, dryRun)

  async function save() {
    if (!template) return
    setIsSaving(true)
    try {
      await onSave(template)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps='handled'
    >
      {dryRun.ok ? (
        <>
          <Text variant='h4'>
            Rose read {dryRun.rows.length} {dryRun.rows.length === 1 ? 'transaction' : 'transactions'}
          </Text>
          <Text
            variant='pMd'
            color='muted'
          >
            Check that the first ones look right before saving.
          </Text>
          <Card style={styles.preview}>
            {dryRun.rows.slice(0, ROWS_PREVIEWED).map((row) => (
              <View
                key={row.rowIndex}
                style={styles.previewRow}
              >
                <View style={styles.previewText}>
                  <Text
                    variant='pSm'
                    numberOfLines={1}
                  >
                    {row.narration || 'No description'}
                  </Text>
                  <Text
                    variant='pSm'
                    color='muted'
                  >
                    {formatDayMonthYear(localDateFromCalendarDate(row.date))}
                  </Text>
                </View>
                <Text
                  variant='pSmBold'
                  color={row.type === 'credit' ? 'success' : 'default'}
                >
                  {row.type === 'credit' ? '+' : '-'}
                  {formatCurrency(row.amount, true)}
                </Text>
              </View>
            ))}
          </Card>
          {warningLines(dryRun.warnings).map((line) => (
            <Text
              key={line}
              variant='pSm'
              color='warning'
            >
              {line}
            </Text>
          ))}
        </>
      ) : (
        <>
          <Text variant='h4'>This template can&apos;t read the statement</Text>
          {dryRun.problems.map((problem) => (
            <Text
              key={problem}
              variant='pSm'
              color='error'
            >
              {problem}
            </Text>
          ))}
        </>
      )}
      <Input
        label='Name'
        value={state.name}
        placeholder='e.g. Savings account'
        onChangeText={(value) => dispatch({ type: 'edit', field: 'name', value })}
      />
      <Input
        label='Bank'
        value={state.bank}
        placeholder='e.g. Example Bank'
        onChangeText={(value) => dispatch({ type: 'edit', field: 'bank', value })}
      />
      <View style={styles.buttons}>
        <Button
          title='Back'
          type='outline'
          containerStyle={styles.button}
          onPress={() => dispatch({ type: 'go-to', step: 'columns' })}
        />
        <Button
          title={saveLabel}
          disabled={!template}
          isLoading={isSaving}
          containerStyle={styles.button}
          onPress={save}
        />
      </View>
    </ScrollView>
  )
}
