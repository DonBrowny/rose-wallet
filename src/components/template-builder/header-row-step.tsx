import { StatementRowGrid } from '@/components/statement-row-grid/statement-row-grid'
import { Button } from '@/components/ui/button/button'
import { Text } from '@/components/ui/text/text'
import type {
  TemplateBuilderAction,
  TemplateBuilderState,
} from '@/utils/statement-template-builder/template-builder-state'
import { findHeaderRowCandidates } from '@/utils/statement/find-header-row-candidates'
import { HEADER_SCAN_LIMIT } from '@/utils/statement/find-header-row'
import { useMemo, useState, type Dispatch } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { styles } from './template-builder.styles'

const ROWS_SHOWN = 20
/** Rows shown under the lowest suggested header, so its first transactions are visible. */
const ROWS_UNDER_HEADER = 6

interface HeaderRowStepProps {
  state: TemplateBuilderState
  dispatch: Dispatch<TemplateBuilderAction>
  intro: string
  cancelLabel: string
  onCancel: () => void
}

export function HeaderRowStep({ state, dispatch, intro, cancelLabel, onCancel }: HeaderRowStepProps) {
  const { rows, headerRowIndex } = state
  const candidates = useMemo(() => new Set(findHeaderRowCandidates(rows).map((c) => c.rowIndex)), [rows])
  const scanLimit = Math.min(rows.length, HEADER_SCAN_LIMIT)
  const lowest = Math.max(headerRowIndex ?? 0, ...candidates)
  const [shown, setShown] = useState(Math.min(scanLimit, Math.max(ROWS_SHOWN, lowest + ROWS_UNDER_HEADER)))

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      <Text variant='h4'>Which row names the columns?</Text>
      <Text
        variant='pMd'
        color='muted'
      >
        {intro}
      </Text>
      <Text
        variant='pSm'
        color='muted'
      >
        {candidates.size > 0
          ? 'Highlighted rows look like headers. Tap the row with the column names, such as Date and Amount.'
          : 'Tap the row with the column names, such as Date and Amount.'}
      </Text>
      <StatementRowGrid
        rows={rows.slice(0, shown)}
        candidateRows={candidates}
        selectedRow={headerRowIndex}
        onSelectRow={(rowIndex) => dispatch({ type: 'choose-header-row', rowIndex })}
      />
      {shown < scanLimit && (
        <Pressable
          accessibilityRole='button'
          onPress={() => setShown(Math.min(scanLimit, shown + ROWS_SHOWN))}
        >
          <Text
            variant='pSm'
            color='primary'
            style={styles.link}
          >
            Show more rows
          </Text>
        </Pressable>
      )}
      <View style={styles.buttons}>
        <Button
          title={cancelLabel}
          type='outline'
          containerStyle={styles.button}
          onPress={onCancel}
        />
        <Button
          title='Next'
          disabled={headerRowIndex === null}
          containerStyle={styles.button}
          onPress={() => dispatch({ type: 'go-to', step: 'columns' })}
        />
      </View>
    </ScrollView>
  )
}
