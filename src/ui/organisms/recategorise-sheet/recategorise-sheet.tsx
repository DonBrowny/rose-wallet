import type { CategoryLook } from '@/utils/category/category-look'
import { CategoryOption } from '@/ui/molecules/category-option/category-option'
import { ToggleRow } from '@/ui/molecules/toggle-row/toggle-row'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { useState } from 'react'
import { View } from 'react-native'
import { RECATEGORISE_COLUMNS, styles } from './recategorise-sheet.styles'

/** A category the sheet offers. */
export interface PickerCategory {
  id: number
  name: string
  look: CategoryLook
}

export interface RecategoriseSheetProps {
  visible: boolean
  merchantName: string
  categories: PickerCategory[]
  /** The expense's category, chosen when the sheet opens; null when it has none. */
  currentCategoryId: number | null
  /**
   * How many other expenses the merchant has: the switch says how many will move. Null leaves the switch
   * out (an expense with no merchant).
   */
  pastExpenseCount: number | null
  onClose: () => void
  /** "Move to …": the chosen category, and whether the merchant's other and new expenses follow. */
  onMove: (categoryId: number, allFromMerchant: boolean) => void
}

/** The sheet's state and data, as a screen passes them to the view the sheet opens over. */
export type RecategoriseState = Pick<
  RecategoriseSheetProps,
  'visible' | 'categories' | 'pastExpenseCount' | 'onClose' | 'onMove'
>

/** "6 past expenses, and new ones as they arrive". */
export function pastExpensesLine(count: number): string {
  if (count === 0) return 'New ones as they arrive'
  return `${count} past expense${count === 1 ? '' : 's'}, and new ones as they arrive`
}

function rowsOf<T>(items: T[], size: number): T[][] {
  const rows: T[][] = []
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size))
  return rows
}

/**
 * Move an expense to another category (60-Expense-recategorise): the grid of categories with the current
 * one chosen, the switch "Also use for all expenses from <merchant>" (off), Cancel and "Move to <category>".
 * Nothing changes until Move. Move is off until a different category is chosen or the switch is on.
 */
export function RecategoriseSheet({
  visible,
  merchantName,
  categories,
  currentCategoryId,
  pastExpenseCount,
  onClose,
  onMove,
}: RecategoriseSheetProps) {
  const [chosenId, setChosenId] = useState<number | null>(null)
  const [allFromMerchant, setAllFromMerchant] = useState(false)
  const selectedId = chosenId ?? currentCategoryId
  const selected = categories.find((category) => category.id === selectedId)
  const canMove = !!selected && (selected.id !== currentCategoryId || allFromMerchant)

  function close() {
    setChosenId(null)
    setAllFromMerchant(false)
    onClose()
  }

  function move() {
    if (!selected || !canMove) return
    onMove(selected.id, allFromMerchant)
    close()
  }

  return (
    <BottomSheet
      testID='recategorise-sheet'
      visible={visible}
      onClose={close}
      label={`Recategorise · ${merchantName}`}
      title='Move to a category'
      scrollable
      actions={{
        secondary: { label: 'Cancel', onPress: close, testID: 'recategorise-cancel' },
        primary: {
          label: selected ? `Move to ${selected.name}` : 'Move',
          onPress: move,
          disabled: !canMove,
          testID: 'recategorise-move',
        },
      }}
    >
      <View
        accessibilityRole='radiogroup'
        style={styles.grid}
      >
        {rowsOf(categories, RECATEGORISE_COLUMNS).map((row) => (
          <View
            key={row[0].id}
            style={styles.row}
          >
            {/* Equal cells, the last row's empty ones included, so every row keeps the columns' width. */}
            {Array.from({ length: RECATEGORISE_COLUMNS }, (_, index) => {
              const category = row[index]
              return (
                <View
                  key={category?.id ?? `empty-${index}`}
                  style={styles.cell}
                >
                  {category ? (
                    <CategoryOption
                      testID={`recategorise-option-${category.id}`}
                      name={category.name}
                      look={category.look}
                      selected={category.id === selectedId}
                      onPress={() => setChosenId(category.id)}
                      style={styles.option}
                    />
                  ) : null}
                </View>
              )
            })}
          </View>
        ))}
      </View>
      {pastExpenseCount === null ? null : (
        <ToggleRow
          testID='recategorise-all'
          label={`Also use for all expenses from ${merchantName}`}
          description={pastExpensesLine(pastExpenseCount)}
          value={allFromMerchant}
          onValueChange={setAllFromMerchant}
          style={styles.switch}
        />
      )}
    </BottomSheet>
  )
}
