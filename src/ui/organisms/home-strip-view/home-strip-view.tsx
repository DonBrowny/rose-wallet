import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryAddedNote } from '@/ui/molecules/category-added-note/category-added-note'
import { CategoryNameField } from '@/ui/molecules/category-name-field/category-name-field'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { CategoryOption } from '@/ui/molecules/category-option/category-option'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { rowsOf } from '@/utils/array/rows-of'
import { KEYBOARD_ROOM } from '@/ui/molecules/close-match-note/close-match-note'
import { Check, CircleAlert, LayoutGrid, RotateCw } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { HOME_STRIP_COLUMNS, HOME_STRIP_COUNT_ICON_SIZE, styles } from './home-strip-view.styles'

/** How many categories the Home strip holds. */
export const HOME_STRIP_SIZE = 4

export interface HomeStripViewProps {
  /** Every category, in the order they were made. Undefined while they load. */
  categories?: PickerCategory[]
  /** The ids of the chosen categories. */
  selected: number[]
  /** The categories could not be loaded. */
  failed?: boolean
  /** A tap on a category: choose it, or clear it. */
  onToggle: (id: number) => void
  /**
   * "Add your own" (#122): makes a category, or gives back the one with that name in other capitals. The screen
   * chooses it while fewer than four are; it reaches the strip only on Save.
   */
  onCreateCategory: (name: string) => Promise<void>
  /** Opens with this name typed in "Add your own": for the gallery. */
  startName?: string
  /** Opens as if this category had just been made here, with its line: for the gallery. */
  startAdded?: string
  /** Opens with the line that says the category could not be made: for the gallery. */
  startCreateFailed?: boolean
  onBack: () => void
  onCancel: () => void
  /** Only when exactly four are chosen (all of them, with fewer than four categories). */
  onSave: () => void
  /** The choice is being saved: Save is off, so a second tap saves nothing twice. */
  saving?: boolean
  onRetry: () => void
}

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four']

/** How many have to be chosen: four, or every category when there are fewer. */
export function stripSize(categories: PickerCategory[]): number {
  return Math.min(HOME_STRIP_SIZE, categories.length)
}

/**
 * Home strip categories (57): pick exactly four categories for Home and New expense. While four are chosen the
 * others dim, until one is cleared. "Add your own", under the grid, makes a new one.
 */
export function HomeStripView({
  categories,
  selected,
  failed = false,
  saving = false,
  onToggle,
  onCreateCategory,
  onBack,
  onCancel,
  onSave,
  onRetry,
  startName,
  startAdded,
  startCreateFailed = false,
}: HomeStripViewProps) {
  const [draft, setDraft] = useState(startName ?? '')
  const [added, setAdded] = useState<string | null>(startAdded ?? null)
  const [busy, setBusy] = useState(false)
  const [createFailed, setCreateFailed] = useState(startCreateFailed)
  const needed = categories ? stripSize(categories) : HOME_STRIP_SIZE
  const chosen = categories?.filter((category) => selected.includes(category.id)).length ?? 0
  const full = chosen >= needed

  async function create(name: string) {
    if (busy) return
    setBusy(true)
    setCreateFailed(false)
    try {
      await onCreateCategory(name)
      setAdded(name)
      setDraft('')
    } catch (error) {
      console.warn('Making the category failed', error)
      setCreateFailed(true)
    } finally {
      setBusy(false)
    }
  }

  // "Use Groceries": the existing one is chosen, if there is room.
  function chooseExisting(name: string) {
    const existing = categories?.find((category) => category.name === name)
    if (existing && !selected.includes(existing.id) && !full) onToggle(existing.id)
    setAdded(null)
    setDraft('')
  }

  function body(list: PickerCategory[]) {
    return (
      <KeyboardAwareScrollView
        testID='home-strip-list'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        // A field stays above the keyboard, with room under it for its close match or line, and the buttons
        // under it take the first tap.
        keyboardShouldPersistTaps='handled'
        bottomOffset={KEYBOARD_ROOM}
      >
        <Text
          variant='caption'
          tone='muted'
          paragraph
        >
          Pick exactly {COUNT_WORDS[needed]} for quick access on Home and when you add an expense.
        </Text>
        <View style={styles.status}>
          <View
            testID='home-strip-count'
            accessibilityLiveRegion='polite'
            style={styles.count(full)}
          >
            {full ? (
              <Icon
                icon={Check}
                color='positiveText'
                size={HOME_STRIP_COUNT_ICON_SIZE}
              />
            ) : null}
            <Text
              variant='meta'
              weight='medium'
              numberOfLines={1}
              style={styles.countLabel(full)}
            >
              {chosen} of {needed} selected
            </Text>
          </View>
          <Text
            variant='meta'
            tone='subtle'
            align='right'
            style={styles.hint}
          >
            {full ? 'Remove one to pick another' : `Pick ${needed - chosen} more`}
          </Text>
        </View>
        <View style={styles.grid}>
          {rowsOf(list, HOME_STRIP_COLUMNS).map((row) => (
            <View
              key={row[0].id}
              style={styles.row}
            >
              {/* Equal cells, the last row's empty ones included, so every row keeps the columns' width. */}
              {Array.from({ length: HOME_STRIP_COLUMNS }, (_, index) => {
                const category = row[index]
                const isSelected = category ? selected.includes(category.id) : false
                return (
                  <View
                    key={category?.id ?? `empty-${index}`}
                    style={styles.cell}
                  >
                    {category ? (
                      <CategoryOption
                        testID={`home-strip-option-${category.id}`}
                        name={category.name}
                        look={category.look}
                        multiple
                        selected={isSelected}
                        dimmed={full && !isSelected}
                        onPress={() => onToggle(category.id)}
                        style={styles.option}
                      />
                    ) : null}
                  </View>
                )
              })}
            </View>
          ))}
        </View>
        <CategoryNameField
          testID='home-strip-add'
          label='Add your own'
          value={draft}
          onChangeText={setDraft}
          names={list.map(({ name }) => name)}
          onCreate={create}
          onUse={chooseExisting}
          disabled={busy}
        />
        {createFailed ? (
          <Text
            testID='home-strip-add-failed'
            variant='meta'
            tone='danger'
            accessibilityLiveRegion='polite'
          >
            Rose couldn’t add the category. Try again.
          </Text>
        ) : added && list.some(({ name }) => name === added) ? (
          <CategoryAddedNote
            testID='home-strip-added'
            name={added}
          />
        ) : null}
      </KeyboardAwareScrollView>
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Home strip categories'
        onBack={onBack}
      />
      {failed ? (
        <EmptyState
          testID='home-strip-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your categories. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : categories?.length === 0 ? (
        <EmptyState
          testID='home-strip-empty'
          icon={LayoutGrid}
          title='No categories yet'
          text='Categories you make show here, ready to put on Home.'
          style={styles.state}
        />
      ) : categories ? (
        body(categories)
      ) : (
        <View style={styles.loading} />
      )}
      <FooterActionBar
        testID='home-strip-actions'
        secondary={{ label: 'Cancel', onPress: onCancel, testID: 'home-strip-cancel' }}
        primary={{
          label: 'Save',
          onPress: onSave,
          disabled: saving || !categories || needed === 0 || chosen !== needed,
          testID: 'home-strip-save',
        }}
      />
    </View>
  )
}
