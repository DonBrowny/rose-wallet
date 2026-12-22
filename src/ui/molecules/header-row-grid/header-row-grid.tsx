import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Check, Columns3 } from 'lucide-react-native'
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import { CHECK_SIZE, COLUMNS_ICON_SIZE, styles } from './header-row-grid.styles'

export interface HeaderRowGridProps {
  /** The rows shown, as text, from the sheet's first row. Every row has a cell for each column. */
  rows: string[][]
  /** Width of each column, in dp. */
  columnWidths: number[]
  /** How many columns have a name: "6 columns". */
  columnCount: number
  /** Row indexes that look like a header: a dashed outline. */
  candidates: number[]
  /** The chosen row: a solid outline and a check. */
  selectedRow: number | null
  onSelectRow: (rowIndex: number) => void
  /** The grid; each row gets `${testID}-row-${index}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * The first rows of a statement, to pick the one that names the columns (40, 41). The row numbers stay fixed while
 * the cells scroll sideways, so the page itself never does. Rows 44 dp high.
 */
export function HeaderRowGrid({
  rows,
  columnWidths,
  columnCount,
  candidates,
  selectedRow,
  onSelectRow,
  testID,
  style,
}: HeaderRowGridProps) {
  const isCandidate = new Set(candidates)
  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.legend}>
        {candidates.length > 0 ? (
          <>
            <View style={styles.swatch} />
            <Text
              variant='meta'
              tone='subtle'
            >
              Looks like a header
            </Text>
          </>
        ) : null}
        <View style={styles.count}>
          <Icon
            icon={Columns3}
            color='iconSubtle'
            size={COLUMNS_ICON_SIZE}
          />
          <Text
            variant='meta'
            tone='subtle'
          >
            {columnCount === 1 ? '1 column' : `${columnCount} columns`}
          </Text>
        </View>
      </View>
      <View
        testID={testID}
        style={styles.grid}
      >
        <View style={styles.body}>
          <View
            style={styles.numbers}
            importantForAccessibility='no-hide-descendants'
            accessibilityElementsHidden
          >
            {rows.map((_, index) => (
              <Pressable
                key={index}
                onPress={() => onSelectRow(index)}
                style={styles.numberCell(index > 0, index === selectedRow)}
              >
                {index === selectedRow ? (
                  <Icon
                    icon={Check}
                    color='brandOnSelected'
                    size={CHECK_SIZE}
                    strokeWidth={2}
                  />
                ) : (
                  <Text
                    variant='label'
                    tone='subtle'
                    tabular
                  >
                    {index + 1}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            <View>
              {rows.map((cells, index) => {
                const selected = index === selectedRow
                const text = cells.filter(Boolean).join(', ')
                return (
                  <Pressable
                    key={index}
                    testID={testID ? `${testID}-row-${index}` : undefined}
                    accessibilityRole='button'
                    accessibilityLabel={`Row ${index + 1}: ${text || 'empty'}`}
                    accessibilityHint={isCandidate.has(index) ? 'Looks like a header' : undefined}
                    accessibilityState={{ selected }}
                    onPress={() => onSelectRow(index)}
                    style={styles.row(index > 0, selected)}
                  >
                    {cells.map((cell, column) => (
                      <View
                        key={column}
                        style={styles.cell(columnWidths[column] ?? 0)}
                      >
                        <Text
                          variant='meta'
                          tone='secondary'
                          weight={selected ? 'semibold' : undefined}
                          numberOfLines={1}
                          style={selected ? styles.selectedText : undefined}
                        >
                          {cell}
                        </Text>
                      </View>
                    ))}
                  </Pressable>
                )
              })}
            </View>
          </ScrollView>
        </View>
        {candidates
          .filter((index) => index !== selectedRow && index < rows.length)
          .map((index) => (
            <View
              key={index}
              testID={testID ? `${testID}-candidate-${index}` : undefined}
              pointerEvents='none'
              style={styles.candidate(index)}
            />
          ))}
        {selectedRow !== null && selectedRow < rows.length ? (
          <View
            testID={testID ? `${testID}-selected` : undefined}
            pointerEvents='none'
            style={styles.selected(selectedRow)}
          />
        ) : null}
      </View>
    </View>
  )
}
