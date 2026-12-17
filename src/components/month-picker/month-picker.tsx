import { Text } from '@/components/ui/text/text'
import { useGetEarliestExpenseDate } from '@/hooks/use-get-expenses-by-month'
import { CalendarMonth, generateMonthOptions, MonthOption } from '@/utils/date/generate-month-options'
import { FlashList } from '@shopify/flash-list'
import { memo, useCallback, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { styles } from './month-picker.styles'

interface MonthPickerProps {
  selectedYear: number
  selectedMonth: number
  onMonthSelect: (year: number, month: number) => void
}

function isBefore(a: CalendarMonth, b: CalendarMonth): boolean {
  return a.year * 12 + a.month < b.year * 12 + b.month
}

const PILL_WIDTH = 100
const PILL_GAP = 8

export const MonthPicker = memo(function MonthPicker({ selectedYear, selectedMonth, onMonthSelect }: MonthPickerProps) {
  const { theme } = useUnistyles()

  const { data: earliestExpense } = useGetEarliestExpenseDate()
  // From the earliest expense, or the selected month if that is older (the list is newest first,
  // so the selected month keeps its index once the earliest expense loads)
  const monthOptions = useMemo(() => {
    const selected: CalendarMonth = { year: selectedYear, month: selectedMonth }
    if (!earliestExpense) return generateMonthOptions(selected)
    const earliest: CalendarMonth = { year: earliestExpense.getFullYear(), month: earliestExpense.getMonth() }
    return generateMonthOptions(isBefore(earliest, selected) ? earliest : selected)
  }, [earliestExpense, selectedYear, selectedMonth])
  // Start on the month asked for (a link can open an older month); later picks scroll by hand
  const [initialIndex] = useState(() =>
    Math.max(
      0,
      monthOptions.findIndex((option) => option.year === selectedYear && option.month === selectedMonth)
    )
  )

  const handleMonthPress = useCallback(
    (year: number, month: number) => {
      onMonthSelect(year, month)
    },
    [onMonthSelect]
  )

  const renderItem = useCallback(
    ({ item }: { item: MonthOption }) => {
      const isSelected = item.year === selectedYear && item.month === selectedMonth

      return (
        <Pressable
          style={[styles.pill, isSelected && { backgroundColor: theme.legacy.colors.primary }]}
          onPress={() => handleMonthPress(item.year, item.month)}
        >
          <Text
            variant='pSm'
            color={isSelected ? 'surface' : 'muted'}
            style={isSelected && styles.selectedText}
          >
            {item.label}
          </Text>
        </Pressable>
      )
    },
    [selectedYear, selectedMonth, theme.legacy.colors.primary, handleMonthPress]
  )

  const keyExtractor = useCallback((item: MonthOption) => `${item.year}-${item.month}`, [])

  return (
    <View style={styles.container}>
      <FlashList
        data={monthOptions}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        initialScrollIndex={initialIndex}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        snapToInterval={PILL_WIDTH + PILL_GAP}
        decelerationRate='fast'
      />
    </View>
  )
})
