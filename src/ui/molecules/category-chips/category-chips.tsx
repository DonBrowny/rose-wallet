import { Chip } from '@/ui/atoms/chip/chip'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { CategoryAddedNote } from '@/ui/molecules/category-added-note/category-added-note'
import { CategorySearch } from '@/ui/molecules/category-search/category-search'
import { NewCategoryField } from '@/ui/molecules/new-category-field/new-category-field'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import type { CategoryLook } from '@/utils/category/category-look'
import { recentCategories, usesCategorySearch } from '@/utils/category/category-search'
import { Search } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { NAMING_CHIP_COUNT, SEARCH_RESULT_ROWS, styles, type CategoryChipsSize } from './category-chips.styles'

export interface CategoryChipsCategory {
  id: number
  name: string
  look: CategoryLook
  /** Counted expenses, for the search past 12 categories. */
  expenseCount?: number
  /** When an expense was last filed under it, in ms: past 12 categories, the chips are the recent ones. */
  lastUsed?: number | null
}

export interface CategoryChipsProps {
  /** In the order shown. */
  categories: CategoryChipsCategory[]
  selectedId: number | null
  onSelect: (id: number) => void
  /** s is the smaller chip under the review card (13), l the 44 dp one of a sheet (77). Defaults to m. */
  size?: CategoryChipsSize
  /** With only some of the categories here: "All categories", last (77), opens the rest. */
  onShowAll?: () => void
  /**
   * Makes a category from "+ New" (66, 67), or gives back the one with that name in other capitals; it is chosen at
   * once (68). Left out, there is no "+ New".
   */
  onCreateCategory?: (name: string) => Promise<CategoryChipsCategory>
  /** Opens with "+ New" pressed and this name typed: for the gallery. */
  startNaming?: string
  /** Opens as if this category had just been made here, with its line (68): for the gallery. */
  startCreated?: CategoryChipsCategory
  /** Opens with the line that says the category could not be made: for the gallery. */
  startFailed?: boolean
  /** Past 12 categories, opens with the search open and this typed: for the gallery. */
  startQuery?: string
  /**
   * Each chip gets `${testID}-${id}`; "All categories" `-all`, "+ New" `-new`, the name field `-name`, the line after it `-added`. Past 12
   * categories, "Search" `-search` and the search `-find` (see CategorySearch).
   */
  testID?: string
}

/**
 * A few categories to pick one from (11-Manual-entry, 13-SMS-review), and "+ New" last (66).
 *
 * With "+ New" and more than 12 categories, the chips are the four used most lately (the chosen one among them) and
 * "Search" takes the place of "+ New": it opens the search of 71 under the chips, where "Create “…”" does what ✓ does.
 */
export function CategoryChips({
  categories,
  selectedId,
  onSelect,
  size = 'm',
  onShowAll,
  onCreateCategory,
  startNaming,
  startCreated,
  startFailed = false,
  startQuery,
  testID = 'category',
}: CategoryChipsProps) {
  const [naming, setNaming] = useState(startNaming !== undefined)
  const [draft, setDraft] = useState(startNaming ?? '')
  // The category made here, until the list has it, and for the line that says it was added.
  const [created, setCreated] = useState<CategoryChipsCategory | null>(startCreated ?? null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(startFailed)
  const [searching, setSearching] = useState(startQuery !== undefined)
  const [query, setQuery] = useState(startQuery ?? '')
  // Set once a category is made with "+ New", so the thirteenth does not swap the chips for the search.
  const [keepAll, setKeepAll] = useState(false)
  const shown = created && !categories.some(({ id }) => id === created.id) ? [...categories, created] : categories
  const searchMode = !!onCreateCategory && !keepAll && usesCategorySearch(shown.length)

  function choose(id: number) {
    setFailed(false)
    setNaming(false)
    setDraft('')
    setSearching(false)
    setQuery('')
    onSelect(id)
  }

  async function create(name: string) {
    if (!onCreateCategory || busy) return
    setBusy(true)
    setFailed(false)
    if (!searchMode) setKeepAll(true)
    try {
      const category = await onCreateCategory(name)
      setCreated(category)
      choose(category.id)
    } catch (error) {
      console.warn('Making the category failed', error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  function chooseExisting(name: string) {
    const existing = shown.find((category) => category.name === name)
    if (existing) choose(existing.id)
  }

  // Past 12, the recent ones, as they were when the chips first showed: a chip never moves under a finger because the
  // last uses changed. Only a choice from the search adds one, first.
  const [recentIds, setRecentIds] = useState(() =>
    recentCategories(shown, selectedId, NAMING_CHIP_COUNT).map(({ id }) => id)
  )
  const kept = recentIds.flatMap((id) => shown.find((category) => category.id === id) ?? [])
  const others = shown.filter(({ id }) => !recentIds.includes(id))
  const recent = [...kept, ...recentCategories(others, null, NAMING_CHIP_COUNT - kept.length)]
  const chosen = others.find(({ id }) => id === selectedId)
  if (searchMode && chosen) {
    setRecentIds([chosen.id, ...recentIds].slice(0, NAMING_CHIP_COUNT))
  }

  // While a name is typed, the first row stays in reach above the keyboard (67).
  const chips = searchMode ? recent : naming ? shown.slice(0, NAMING_CHIP_COUNT) : shown

  return (
    <View style={styles.container(size)}>
      <SectionLabel title='Category' />
      <View style={styles.chips(size)}>
        {chips.map(({ id, name, look }) => (
          <Chip
            key={id}
            testID={`${testID}-${id}`}
            size={size}
            label={name}
            icon={look.kind === 'letter' ? undefined : look.icon}
            letter={look.kind === 'letter' ? look : undefined}
            selected={id === selectedId}
            onPress={() => choose(id)}
          />
        ))}
        {searchMode && !searching ? (
          <Chip
            testID={`${testID}-search`}
            size={size}
            kind='new'
            icon={Search}
            label='Search'
            accessibilityLabel='Search or add a category'
            onPress={() => {
              setFailed(false)
              setSearching(true)
            }}
          />
        ) : null}
        {onCreateCategory && !searchMode && !naming ? (
          <Chip
            testID={`${testID}-new`}
            size={size}
            kind='new'
            label='New'
            accessibilityLabel='New category'
            onPress={() => {
              setFailed(false)
              setNaming(true)
            }}
          />
        ) : null}
        {onShowAll ? (
          <TextButton
            testID={`${testID}-all`}
            label='All categories'
            onPress={onShowAll}
            style={styles.all}
          />
        ) : null}
      </View>
      {searching && searchMode ? (
        <CategorySearch
          testID={`${testID}-find`}
          query={query}
          onChangeQuery={setQuery}
          categories={shown}
          selectedId={selectedId}
          onChoose={choose}
          onCreate={create}
          showRecent={false}
          rows={SEARCH_RESULT_ROWS}
          autoFocus={startQuery === undefined}
          testOnly_focused={startQuery !== undefined}
          style={styles.after}
        />
      ) : naming ? (
        <NewCategoryField
          testID={`${testID}-name`}
          value={draft}
          onChangeText={setDraft}
          names={shown.map(({ name }) => name)}
          onCreate={create}
          onUse={chooseExisting}
          autoFocus={startNaming === undefined}
          style={styles.after}
        />
      ) : created && created.id === selectedId ? (
        <CategoryAddedNote
          testID={`${testID}-added`}
          name={created.name}
          style={styles.after}
        />
      ) : null}
      {failed ? (
        <Text
          testID={`${testID}-create-failed`}
          variant='meta'
          tone='danger'
          accessibilityLiveRegion='polite'
        >
          Rose couldn’t add the category. Try again.
        </Text>
      ) : null}
    </View>
  )
}
