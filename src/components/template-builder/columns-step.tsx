import { CategoryChip } from '@/components/category-chip/category-chip'
import { ColumnRoleCard } from '@/components/column-role-card/column-role-card'
import { Button } from '@/components/ui/button/button'
import { Input } from '@/components/ui/input/input'
import { Text } from '@/components/ui/text/text'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { cellText, columnSamples } from '@/utils/statement-template-builder/cell-text'
import {
  columnStepProblems,
  columnValues,
  dateFormatInference,
  type TemplateBuilderAction,
  type TemplateBuilderState,
} from '@/utils/statement-template-builder/template-builder-state'
import type { DateFormatInference } from '@/utils/statement/infer-date-format'
import { parseDateText } from '@/utils/statement/parse-date-text'
import type { StatementColumnRole } from '@/utils/statement/types'
import { useMemo, type Dispatch } from 'react'
import { ScrollView, View } from 'react-native'
import { styles } from './template-builder.styles'

interface ColumnsStepProps {
  state: TemplateBuilderState
  dispatch: Dispatch<TemplateBuilderAction>
}

/** "Day first: 05/04/24 is 5 Apr 2024", from the first value the format reads. */
function dateFormatLabel(format: string, values: string[], dayFirst: boolean): string {
  const order = dayFirst ? 'Day first' : 'Month first'
  for (const value of values) {
    const date = parseDateText(value.trim(), format)
    if (date) return `${order}: ${value.trim()} is ${formatDayMonthYear(localDateFromCalendarDate(date))}`
  }
  return `${order} (${format})`
}

function DateQuestion({
  inference,
  values,
  chosen,
  onChoose,
}: {
  inference: DateFormatInference
  values: string[]
  chosen: string | null
  onChoose: (format: string) => void
}) {
  if (inference.kind === 'unknown') {
    return (
      <Text
        variant='pSm'
        color='error'
      >
        Rose can&apos;t read these values as dates.
      </Text>
    )
  }
  if (inference.kind !== 'ambiguous') return null
  return (
    <View style={styles.question}>
      <Text variant='pSmBold'>How are the dates written?</Text>
      {inference.formats.map((format, index) => (
        <CategoryChip
          key={format}
          label={dateFormatLabel(format, values, index === 0)}
          isSelected={chosen === format}
          style={styles.chip}
          onPress={() => onChoose(format)}
        />
      ))}
    </View>
  )
}

export function ColumnsStep({ state, dispatch }: ColumnsStepProps) {
  const { rows, headerRowIndex, roles } = state
  const headerRow = useMemo(() => Array.from(rows[headerRowIndex ?? 0] ?? []), [rows, headerRowIndex])
  const inference = useMemo(
    () => dateFormatInference({ rows, headerRowIndex, roles: { date: roles.date } }),
    [rows, headerRowIndex, roles.date]
  )
  const dateValues = useMemo(() => {
    if (roles.date === undefined || headerRowIndex === null) return []
    return columnValues(rows, headerRowIndex, roles.date).filter((value): value is string => typeof value === 'string')
  }, [rows, headerRowIndex, roles.date])

  if (headerRowIndex === null) return null
  const problems = columnStepProblems(state, inference)
  const roleOf = (columnIndex: number) =>
    (Object.entries(roles) as [StatementColumnRole, number][]).find(([, index]) => index === columnIndex)?.[0] ?? null
  const columns = headerRow.flatMap((cell, columnIndex) => {
    const header = cellText(cell)
    return header ? [{ columnIndex, header }] : []
  })

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps='handled'
    >
      <Text variant='h4'>What is in each column?</Text>
      <Text
        variant='pMd'
        color='muted'
      >
        Mark the date, the description, and the debit and credit columns, or the one amount column. A reference column
        is optional; leave the rest blank.
      </Text>
      {columns.map(({ columnIndex, header }) => {
        const role = roleOf(columnIndex)
        return (
          <ColumnRoleCard
            key={columnIndex}
            header={header}
            samples={columnSamples(rows, headerRowIndex, columnIndex)}
            role={role}
            onAssign={(next) => dispatch({ type: 'assign-role', columnIndex, role: next })}
          >
            {role === 'date' && inference && (
              <DateQuestion
                inference={inference}
                values={dateValues}
                chosen={state.chosenDateFormat}
                onChoose={(format) => dispatch({ type: 'choose-date-format', format })}
              />
            )}
            {role === 'amount' && (
              <View style={styles.question}>
                <Input
                  label='Credits end with'
                  value={state.crMarker}
                  autoCapitalize='none'
                  autoCorrect={false}
                  helperText='Amounts ending with this, or with a minus sign, are money in. The rest are money out.'
                  onChangeText={(value) => dispatch({ type: 'edit', field: 'crMarker', value })}
                />
                <Input
                  label='Debits end with (optional)'
                  value={state.drMarker}
                  autoCapitalize='none'
                  autoCorrect={false}
                  onChangeText={(value) => dispatch({ type: 'edit', field: 'drMarker', value })}
                />
              </View>
            )}
          </ColumnRoleCard>
        )
      })}
      {problems.map((problem) => (
        <Text
          key={problem}
          variant='pSm'
          color='muted'
        >
          {problem}
        </Text>
      ))}
      <View style={styles.buttons}>
        <Button
          title='Back'
          type='outline'
          containerStyle={styles.button}
          onPress={() => dispatch({ type: 'go-to', step: 'header' })}
        />
        <Button
          title='Next'
          disabled={problems.length > 0}
          containerStyle={styles.button}
          onPress={() => dispatch({ type: 'go-to', step: 'save' })}
        />
      </View>
    </ScrollView>
  )
}
