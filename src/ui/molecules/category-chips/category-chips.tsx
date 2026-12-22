import { Chip } from '@/ui/atoms/chip/chip'
import { Text } from '@/ui/atoms/text/text'
import { CategoryAddedNote } from '@/ui/molecules/category-added-note/category-added-note'
import { NewCategoryField } from '@/ui/molecules/new-category-field/new-category-field'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import type { CategoryLook } from '@/utils/category/category-look'
import { useState } from 'react'
import { View } from 'react-native'
import { NAMING_CHIP_COUNT, styles } from './category-chips.styles'

export interface CategoryChipsCategory {
  id: number
  name: string
  look: CategoryLook
}

export interface CategoryChipsProps {
  /** In the order shown. */
  categories: CategoryChipsCategory[]
  selectedId: number | null
  onSelect: (id: number) => void
  /** s is the smaller chip under the review card (13). Defaults to m. */
  size?: 'm' | 's'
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
  /** Each chip gets `${testID}-${id}`; "+ New" `-new`, the name field `-name`, the line after it `-added`. */
  testID?: string
}

/** A few categories to pick one from (11-Manual-entry, 13-SMS-review), and "+ New" last (66). */
export function CategoryChips({
  categories,
  selectedId,
  onSelect,
  size = 'm',
  onCreateCategory,
  startNaming,
  startCreated,
  startFailed = false,
  testID = 'category',
}: CategoryChipsProps) {
  const [naming, setNaming] = useState(startNaming !== undefined)
  const [draft, setDraft] = useState(startNaming ?? '')
  // The category made here, until the list has it, and for the line that says it was added.
  const [created, setCreated] = useState<CategoryChipsCategory | null>(startCreated ?? null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(startFailed)
  const shown = created && !categories.some(({ id }) => id === created.id) ? [...categories, created] : categories

  function choose(id: number) {
    setNaming(false)
    setDraft('')
    onSelect(id)
  }

  async function create(name: string) {
    if (!onCreateCategory || busy) return
    setBusy(true)
    setFailed(false)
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

  // While a name is typed, the first row stays in reach above the keyboard (67).
  const chips = naming ? shown.slice(0, NAMING_CHIP_COUNT) : shown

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
        {onCreateCategory && !naming ? (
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
      </View>
      {naming ? (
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
