import { Text } from '@/components/ui/text/text'
import { cellText } from '@/utils/statement-template-builder/cell-text'
import type { StatementCell } from '@/utils/statement/types'
import { Pressable, ScrollView, View } from 'react-native'
import { styles } from './statement-row-grid.styles'

interface StatementRowGridProps {
  rows: StatementCell[][]
  /** Rows that look like a header, highlighted. */
  candidateRows: ReadonlySet<number>
  selectedRow: number | null
  onSelectRow: (rowIndex: number) => void
}

/** The top of a sheet as a grid. Tapping a row picks it as the header row. */
export function StatementRowGrid({ rows, candidateRows, selectedRow, onSelectRow }: StatementRowGridProps) {
  const columnCount = Math.max(1, ...rows.map((row) => row?.length ?? 0))
  const columns = Array.from({ length: columnCount }, (_, index) => index)

  return (
    <ScrollView
      horizontal
      style={styles.scroll}
      contentContainerStyle={styles.grid}
    >
      <View>
        {rows.map((row, rowIndex) => {
          const isSelected = rowIndex === selectedRow
          const isCandidate = candidateRows.has(rowIndex)
          return (
            <Pressable
              key={rowIndex}
              testID={`statement-row-${rowIndex}`}
              accessibilityRole='button'
              accessibilityState={{ selected: isSelected }}
              accessibilityHint={isCandidate ? 'Looks like a header row' : undefined}
              onPress={() => onSelectRow(rowIndex)}
              style={styles.row(isSelected, isCandidate)}
            >
              <Text
                variant='pSm'
                color='muted'
                style={styles.rowNumber}
              >
                {rowIndex + 1}
              </Text>
              {columns.map((columnIndex) => (
                <Text
                  key={columnIndex}
                  variant={isSelected ? 'pSmBold' : 'pSm'}
                  numberOfLines={1}
                  style={styles.cell}
                >
                  {cellText(row?.[columnIndex])}
                </Text>
              ))}
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}
