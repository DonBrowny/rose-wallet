import { Text } from '@/ui/atoms/text/text'
import { CategoryAddedNote } from '@/ui/molecules/category-added-note/category-added-note'
import { CategoryOption } from '@/ui/molecules/category-option/category-option'
import { CATEGORY_SEARCH_ROWS, CategorySearch } from '@/ui/molecules/category-search/category-search'
import { NewCategoryField } from '@/ui/molecules/new-category-field/new-category-field'
import { NewCategoryOption } from '@/ui/molecules/new-category-option/new-category-option'
import { ToggleRow } from '@/ui/molecules/toggle-row/toggle-row'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { rowsOf } from '@/utils/array/rows-of'
import type { CategoryLook } from '@/utils/category/category-look'
import { searchCategories, usesCategorySearch } from '@/utils/category/category-search'
import { closeCategoryMatch } from '@/utils/category/close-category-match'
import { newCategoryLook } from '@/utils/category/next-color-slot'
import { isNeutralCategoryName } from '@/utils/category/built-in-look'
import { SURE_SAME_MERCHANT, type MerchantCategorySetting } from '@/utils/expense/sure-category'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { RECATEGORISE_COLUMNS, styles } from './recategorise-sheet.styles'

/** A category the sheet offers. */
export interface PickerCategory {
  id: number
  name: string
  look: CategoryLook
  /** Counted expenses, for the search (71). */
  expenseCount?: number
  /** When an expense was last filed under it, in ms, for the search's recent ones. */
  lastUsed?: number | null
}

/** What the sheet says when the category is not for an expense. */
export interface RecategoriseWording {
  label: string
  title: string
  /** The button: "Use Groceries", or "Use" before a category is chosen. */
  action: (category?: string) => string
  /** The button while a new category is named: "Create and use". */
  create: string
}

/** For a merchant's new spends (Settings › Merchants). */
export function newSpendsWording(merchantName: string): RecategoriseWording {
  return {
    label: `New spends · ${merchantName}`,
    title: 'Always file under',
    action: (category) => (category ? `Use ${category}` : 'Use'),
    create: 'Create and use',
  }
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
  /** What the user set for the merchant's new spends: the switch says what happens to those. Defaults to automatic. */
  merchantSetting?: MerchantCategorySetting
  /** Defaults to moving an expense of the merchant. */
  wording?: RecategoriseWording
  onClose: () => void
  /** "Move to …": the chosen category, and whether the merchant's other and new expenses follow. */
  onMove: (categoryId: number, allFromMerchant: boolean) => void
  /**
   * Makes a category from "+ New" (69, 70), or gives back the one with that name in other capitals. Left out, the grid
   * has no "+ New".
   */
  onCreateCategory?: (name: string) => Promise<PickerCategory>
  /** Opens with "+ New" pressed and this name typed: for the gallery. */
  startNaming?: string
  /** Opens with this typed in the search, past 12 categories: for the gallery. */
  startQuery?: string
  /** Opens as if this category had just been made here and chosen, with its line: for the gallery. */
  startCreated?: PickerCategory
  /** Opens with the line that says the category could not be made: for the gallery. */
  startFailed?: boolean
}

/** The sheet's state and data, as a screen passes them to the view the sheet opens over. */
export type RecategoriseState = Pick<
  RecategoriseSheetProps,
  'visible' | 'categories' | 'pastExpenseCount' | 'merchantSetting' | 'onClose' | 'onMove' | 'onCreateCategory'
>

type Cell = PickerCategory | 'new'

/**
 * What the switch does: the merchant's other expenses move, and what happens to its new ones, which is not the same for
 * each setting. "6 past expenses, and new ones as they arrive" when a scan then files them there (sureCategory): the user
 * chose the category for the merchant, or it has enough expenses, all in one category that is not Other.
 */
export function pastExpensesLine(count: number, setting: MerchantCategorySetting, categoryName?: string): string {
  const past = `${count} past expense${count === 1 ? '' : 's'}`
  if (setting === 'always-ask') return `${past}. Rose still asks about new ones`

  const isLearned = count + 1 >= SURE_SAME_MERCHANT && !isNeutralCategoryName(categoryName ?? '')
  const isFiled = setting !== 'automatic' || isLearned
  if (count === 0) return isFiled ? 'New ones as they arrive' : 'Rose suggests it for new ones'
  return `${past}, and ${isFiled ? 'new ones as they arrive' : 'Rose suggests it for new ones'}`
}

/**
 * Move an expense to another category (60-Expense-recategorise): the grid of categories with the current
 * one chosen, the switch "Also use for all expenses from <merchant>" (off), Cancel and "Move to <category>".
 * Nothing changes until Move. Move is off until a different category is chosen or the switch is on.
 *
 * "+ New", last in the grid (69), names a new category (70): the grid keeps its first row, the field takes the
 * rest, and the button becomes "Create and move". ✓ makes it and chooses it, with a line to say so.
 *
 * Past 12 categories the grid becomes the search (71): the recent ones before typing; "Create “…”" and the close
 * matches while typing, with "Create and move" while a name can be made. Create does what ✓ does.
 */
export function RecategoriseSheet({
  visible,
  merchantName,
  categories,
  currentCategoryId,
  pastExpenseCount,
  merchantSetting = 'automatic',
  wording = {
    label: `Recategorise · ${merchantName}`,
    title: 'Move to a category',
    action: (category) => (category ? `Move to ${category}` : 'Move'),
    create: 'Create and move',
  },
  onClose,
  onMove,
  onCreateCategory,
  startNaming,
  startQuery = '',
  startCreated,
  startFailed = false,
}: RecategoriseSheetProps) {
  const [chosenId, setChosenId] = useState<number | null>(startCreated?.id ?? null)
  const [allFromMerchant, setAllFromMerchant] = useState(false)
  const [naming, setNaming] = useState(startNaming !== undefined)
  const [draft, setDraft] = useState(startNaming ?? '')
  // The category made here, until the screen's list has it, and for the line that says it was added.
  const [created, setCreated] = useState<PickerCategory | null>(startCreated ?? null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(startFailed)
  const [query, setQuery] = useState(startQuery)
  // Set once a category is made from the grid, so the twelfth does not swap the grid for the search mid-choice.
  const [keepGrid, setKeepGrid] = useState(false)
  // Counts the closes: a category still being made when the sheet closes is made, but chooses and moves nothing.
  const closes = useRef(0)
  const shown = created && !categories.some(({ id }) => id === created.id) ? [...categories, created] : categories
  const searching = !keepGrid && usesCategorySearch(shown.length)
  const searchCreate =
    searching && onCreateCategory ? searchCategories(query, shown, CATEGORY_SEARCH_ROWS).create : null
  const selectedId = chosenId ?? currentCategoryId
  const selected = shown.find((category) => category.id === selectedId)
  const canMove = !!selected && (selected.id !== currentCategoryId || allFromMerchant)
  // For a merchant that is always asked about, with no other expenses, the switch would do nothing.
  const hasSwitch = pastExpenseCount !== null && (merchantSetting !== 'always-ask' || pastExpenseCount > 0)
  const canCreate = draft.trim().length > 0 && !busy

  function close() {
    closes.current += 1
    setBusy(false)
    setChosenId(null)
    setAllFromMerchant(false)
    setNaming(false)
    setDraft('')
    setCreated(null)
    setFailed(false)
    setQuery('')
    setKeepGrid(false)
    onClose()
  }

  function move() {
    if (!selected || !canMove) return
    onMove(selected.id, allFromMerchant)
    close()
  }

  function choose(id: number) {
    setChosenId(id)
    setFailed(false)
    setNaming(false)
    setDraft('')
    setQuery('')
  }

  function chooseExisting(name: string) {
    const existing = shown.find((category) => category.name === name)
    if (existing) choose(existing.id)
  }

  async function create(name: string): Promise<PickerCategory | null> {
    if (!onCreateCategory || busy) return null
    setBusy(true)
    setFailed(false)
    if (!searching) setKeepGrid(true)
    const opened = closes.current
    try {
      const category = await onCreateCategory(name)
      if (closes.current !== opened) return null
      setCreated(category)
      choose(category.id)
      return category
    } catch (error) {
      console.warn('Making the category failed', error)
      if (closes.current === opened) setFailed(true)
      return null
    } finally {
      if (closes.current === opened) setBusy(false)
    }
  }

  async function createAndMove() {
    if (searchCreate !== null) return moveTo(await create(searchCreate))
    if (!canCreate) return
    const match = closeCategoryMatch(
      draft,
      shown.map(({ name }) => name)
    )
    const existing = match?.exact ? shown.find(({ name }) => name === match.name) : undefined
    moveTo(existing ?? (await create(draft.trim())))
  }

  function moveTo(category: PickerCategory | null) {
    if (!category) return
    onMove(category.id, allFromMerchant)
    close()
  }

  const cells: Cell[] = naming ? shown.slice(0, RECATEGORISE_COLUMNS) : onCreateCategory ? [...shown, 'new'] : shown

  return (
    <BottomSheet
      testID='recategorise-sheet'
      visible={visible}
      onClose={close}
      label={wording.label}
      title={wording.title}
      scrollable
      actions={{
        secondary: { label: 'Cancel', onPress: close, testID: 'recategorise-cancel' },
        primary:
          naming || searchCreate !== null
            ? {
                label: wording.create,
                onPress: createAndMove,
                disabled: searchCreate === null ? !canCreate : busy,
                testID: 'recategorise-create-move',
              }
            : {
                label: wording.action(selected?.name),
                onPress: move,
                disabled: !canMove,
                testID: 'recategorise-move',
              },
      }}
    >
      {searching ? (
        <CategorySearch
          testID='recategorise-search'
          query={query}
          onChangeQuery={setQuery}
          categories={shown}
          selectedId={selectedId}
          onChoose={choose}
          onCreate={onCreateCategory ? create : undefined}
        />
      ) : (
        <View
          accessibilityRole='radiogroup'
          style={styles.grid}
        >
          {rowsOf(cells, RECATEGORISE_COLUMNS).map((row) => (
            <View
              key={cellKey(row[0])}
              style={styles.row}
            >
              {/* Equal cells, the last row's empty ones included, so every row keeps the columns' width. */}
              {Array.from({ length: RECATEGORISE_COLUMNS }, (_, index) => {
                const cell = row[index]
                return (
                  <View
                    key={cell ? cellKey(cell) : `empty-${index}`}
                    style={styles.cell}
                  >
                    {cell === 'new' ? (
                      <NewCategoryOption
                        testID='recategorise-new'
                        onPress={() => {
                          setFailed(false)
                          setNaming(true)
                        }}
                        style={styles.option}
                      />
                    ) : cell ? (
                      <CategoryOption
                        testID={`recategorise-option-${cell.id}`}
                        name={cell.name}
                        look={cell.look}
                        selected={cell.id === selectedId}
                        onPress={() => choose(cell.id)}
                        style={styles.option}
                      />
                    ) : null}
                  </View>
                )
              })}
            </View>
          ))}
        </View>
      )}
      {naming ? (
        <NewCategoryField
          testID='recategorise-name'
          value={draft}
          onChangeText={setDraft}
          names={shown.map(({ name }) => name)}
          onCreate={create}
          onUse={chooseExisting}
          preview={
            draft.trim()
              ? newCategoryLook(
                  draft,
                  shown.map(({ look }) => look)
                )
              : undefined
          }
          autoFocus={startNaming === undefined}
          style={styles.naming}
        />
      ) : created && created.id === selectedId ? (
        <CategoryAddedNote
          testID='recategorise-added'
          name={created.name}
          style={styles.added}
        />
      ) : null}
      {failed ? (
        <Text
          testID='recategorise-create-failed'
          variant='meta'
          tone='danger'
          accessibilityLiveRegion='polite'
          style={styles.added}
        >
          Rose couldn’t add the category. Try again.
        </Text>
      ) : null}
      {hasSwitch ? (
        <ToggleRow
          testID='recategorise-all'
          label={`Also use for all expenses from ${merchantName}`}
          description={pastExpensesLine(pastExpenseCount, merchantSetting, selected?.name)}
          value={allFromMerchant}
          onValueChange={setAllFromMerchant}
          style={styles.switch}
        />
      ) : null}
    </BottomSheet>
  )
}

function cellKey(cell: Cell): string {
  return cell === 'new' ? 'new' : String(cell.id)
}
