import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Chip } from '@/ui/atoms/chip/chip'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { expenseCount } from '@/ui/molecules/category-manage-row/category-manage-row'
import { ColourPicker } from '@/ui/molecules/colour-picker/colour-picker'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { IconPicker } from '@/ui/molecules/icon-picker/icon-picker'
import { KEYBOARD_ROOM } from '@/ui/molecules/close-match-note/close-match-note'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { iconChoices, type CategoryIconKey } from '@/utils/category/category-icons'
import type { CategoryKind } from '@/utils/category/category-kind'
import { categoryLetter, categoryLook } from '@/utils/category/category-look'
import { categoryNameProblem, type CategoryNameProblem } from '@/utils/category/category-name-problem'
import { CATEGORY_NAME_MAX_LENGTH } from '@/utils/category/close-category-match'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { CircleAlert, RotateCw, Tag, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { Keyboard, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { styles } from './category-edit-view.styles'

/** The category being edited, or the start of a new one. */
export interface EditedCategory {
  name: string
  /** A key of CATEGORY_ICONS, or null for the letter. A key the app does not know shows as the letter. */
  icon: string | null
  colorSlot: number
  kind: CategoryKind
  /** Expenses, all time, and what they add up to. */
  count: number
  total: number
  onStrip: boolean
  /** Merchants whose new spends the user always files under it. */
  merchantCount?: number
}

/** What Save gives: the name (trimmed), icon and colour. */
export interface CategoryEdit {
  name: string
  icon: CategoryIconKey | null
  colorSlot: number
}

export interface CategoryEditViewProps {
  /** Undefined while it loads. */
  category?: EditedCategory
  /** "+ New" (72): titled New category, with no delete. */
  isNew?: boolean
  /** The other categories' names: a name one of them has, in any capitals, cannot be saved. */
  otherNames: readonly string[]
  /** It could not be loaded. */
  failed?: boolean
  /** It is not there (deleted meanwhile), or is Other, which cannot change. */
  missing?: boolean
  /** A save or delete runs: Save is off, so a second tap does nothing twice. */
  busy?: boolean
  onSave: (edit: CategoryEdit) => void
  /** After the user confirms. Only for a category of the user's own. */
  onDelete: () => void
  onBack: () => void
  onRetry: () => void
  /** Opens with this name typed: for the gallery. */
  startName?: string
  /** Opens with the delete dialog up: for the gallery and tests. */
  startConfirmDelete?: boolean
}

/**
 * Edit category (73): a preview, the name, an icon (the first keeps the letter) and one of the ten colours, and Save.
 * A category of the user's own can be deleted; a built-in one keeps its name and stays.
 */
export function CategoryEditView({
  category,
  isNew = false,
  failed = false,
  missing = false,
  onBack,
  onRetry,
  ...rest
}: CategoryEditViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title={isNew ? 'New category' : 'Edit category'}
        onBack={onBack}
      />
      {failed || missing ? (
        <EmptyState
          testID='category-edit-error'
          icon={CircleAlert}
          title={failed ? 'Something went wrong' : 'This category is gone'}
          text={
            failed
              ? 'Rose couldn’t load this category. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
              : 'It may have been deleted. Go back to see your categories.'
          }
          actionLabel={failed ? 'Try again' : 'Back to categories'}
          actionIcon={failed ? RotateCw : undefined}
          onAction={failed ? onRetry : onBack}
          style={styles.state}
        />
      ) : category ? (
        <Form
          {...rest}
          category={category}
          isNew={isNew}
        />
      ) : (
        <View style={styles.loading} />
      )}
    </View>
  )
}

type FormProps = Omit<CategoryEditViewProps, 'failed' | 'missing' | 'onBack' | 'onRetry'> & {
  category: EditedCategory
  isNew: boolean
}

function Form({
  category,
  isNew,
  otherNames,
  busy = false,
  onSave,
  onDelete,
  startName,
  startConfirmDelete = false,
}: FormProps) {
  const icons = iconChoices(category.icon)
  const [name, setName] = useState(startName ?? category.name)
  const [icon, setIcon] = useState<CategoryIconKey | null>(icons.find((key) => key === category.icon) ?? null)
  const [colorSlot, setColorSlot] = useState(category.colorSlot)
  const [confirming, setConfirming] = useState(startConfirmDelete)
  const isBuiltIn = category.kind === 'builtIn'
  const trimmed = isBuiltIn ? category.name : name.trim()
  const problem = isBuiltIn ? null : categoryNameProblem(name, otherNames, isNew ? undefined : category.name)
  const shownName = trimmed || (isNew ? 'New category' : category.name)
  const look = categoryLook({ name: shownName, icon, colorSlot })
  const canDelete = !isNew && category.kind === 'yours'

  function save() {
    if (problem || busy) return
    onSave({ name: trimmed, icon, colorSlot })
  }

  // The name field lets go of the focus first: otherwise Android gives it back when the dialog closes, and the
  // keyboard comes up over the form.
  function openConfirm() {
    Keyboard.dismiss()
    setConfirming(true)
  }

  function confirmDelete() {
    setConfirming(false)
    if (!busy) onDelete()
  }

  return (
    <>
      <KeyboardAwareScrollView
        testID='category-edit-form'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
        bottomOffset={KEYBOARD_ROOM}
      >
        <Surface
          testID='category-edit-preview'
          style={styles.preview}
        >
          <CategoryTile
            look={look}
            size={46}
            testID='category-edit-preview-tile'
          />
          <View style={styles.previewText}>
            <Text
              variant='title'
              weight='semibold'
              numberOfLines={1}
            >
              {shownName}
            </Text>
            <Text
              variant='meta'
              tone='subtle'
              numberOfLines={1}
              style={styles.previewSubtitle}
            >
              {category.count > 0
                ? `${expenseCount(category.count)} · ${formatCurrency(category.total)}`
                : 'No expenses yet'}
            </Text>
          </View>
          {/* How it shows in a picker: a picture, not a control. */}
          <View
            pointerEvents='none'
            importantForAccessibility='no-hide-descendants'
            style={styles.previewChip}
          >
            <Chip
              testID='category-edit-preview-chip'
              label={shownName}
              selected
              icon={look.kind === 'icon' || look.kind === 'neutral' ? look.icon : undefined}
              letter={look.kind === 'letter' ? look : undefined}
            />
          </View>
        </Surface>
        <TextField
          testID='category-edit-name'
          label='Name'
          leadingIcon={Tag}
          value={isBuiltIn ? category.name : name}
          onChangeText={setName}
          // A name made before the limit is shown whole, not cut.
          maxLength={Math.max(CATEGORY_NAME_MAX_LENGTH, category.name.length)}
          autoCapitalize='sentences'
          returnKeyType='done'
          disabled={isBuiltIn}
          hint={isBuiltIn ? 'Built-in categories keep their name and can’t be deleted.' : undefined}
          error={nameError(problem)}
        />
        <View>
          <Text
            variant='label'
            tone='subtle'
            style={styles.iconsLabel}
          >
            Icon
          </Text>
          <IconPicker
            testID='category-edit-icon'
            letter={{ kind: 'letter', letter: categoryLetter(shownName), slot: colorSlot }}
            icons={icons}
            value={icon}
            onChange={setIcon}
          />
        </View>
        <View>
          <Text
            variant='label'
            tone='subtle'
            style={styles.coloursLabel}
          >
            Colour
          </Text>
          <ColourPicker
            testID='category-edit-colour'
            value={colorSlot}
            onChange={setColorSlot}
          />
        </View>
        {canDelete ? (
          <View>
            <TextButton
              testID='category-edit-delete'
              label='Delete category'
              icon={Trash2}
              tone='destructive'
              disabled={busy}
              onPress={openConfirm}
            />
            <Text
              variant='meta'
              tone='subtle'
              style={styles.deleteNote}
            >
              Its expenses move to Other. Built-in categories can’t be deleted.
            </Text>
          </View>
        ) : null}
      </KeyboardAwareScrollView>
      <FooterActionBar
        testID='category-edit-actions'
        primary={{ label: 'Save', onPress: save, disabled: busy || problem !== null, testID: 'category-edit-save' }}
      />
      <ConfirmDialog
        testID='category-edit-confirm'
        visible={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={confirmDelete}
        destructive
        title={`Delete ${category.name}?`}
        message={deleteMessage(category)}
        confirmLabel='Delete'
      />
    </>
  )
}

/** What the name field says is wrong; nothing for an empty name, where Save is simply off. */
function nameError(problem: CategoryNameProblem | null): string | undefined {
  if (problem?.kind === 'taken') return `${problem.takenBy} already exists.`
  if (problem?.kind === 'reserved') return 'Rose keeps this name for expenses with no category of their own.'
  // Only a name made before the limit can be longer: the field stops a new one at 20.
  if (problem?.kind === 'tooLong') return `Up to ${CATEGORY_NAME_MAX_LENGTH} characters.`
  return undefined
}

/** What the delete dialog says happens: where the expenses go, which merchants lose it, and that the Home strip does. */
export function deleteMessage({
  count,
  onStrip,
  merchantCount = 0,
}: Pick<EditedCategory, 'count' | 'onStrip' | 'merchantCount'>): string {
  const expenses =
    count === 0
      ? 'It has no expenses.'
      : `${count === 1 ? 'Its 1 expense moves' : `Its ${count.toLocaleString('en-IN')} expenses move`} to Other. Your totals stay the same.`
  const merchants =
    merchantCount === 0
      ? ''
      : merchantCount === 1
        ? ' The merchant you always file under it goes back to Automatic.'
        : ` The ${merchantCount} merchants you always file under it go back to Automatic.`
  return `${expenses}${merchants}${onStrip ? ' It also leaves the Home strip.' : ''}`
}
