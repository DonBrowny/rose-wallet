import { Icon } from '@/ui/atoms/icon/icon'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { CloseMatchNote } from '@/ui/molecules/close-match-note/close-match-note'
import { CATEGORY_NAME_MAX_LENGTH, closeCategoryMatch } from '@/utils/category/close-category-match'
import { Plus, Tag, type LucideIcon } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_NAME_ADD_ICON_SIZE, styles } from './category-name-field.styles'

export interface CategoryNameFieldProps {
  value: string
  onChangeText: (text: string) => void
  /** The names of the categories there are, for the close match. */
  names: readonly string[]
  /** + with a name no category has, ignoring capitals: make it. The name is trimmed and never empty. */
  onCreate: (name: string) => void
  /** "Use Groceries", or + with a name a category has in other capitals: choose that one, by its stored name. */
  onUse: (name: string) => void
  /** Above the field: "Add your own" (57). */
  label?: string
  /** Defaults to "Category name". Also what TalkBack reads when there is no label. */
  placeholder?: string
  /** Defaults to a tag. */
  leadingIcon?: LucideIcon
  /** A line under the field while a new name is typed, from that name: 37's "Tap + to add “Stationery” …". */
  hint?: (name: string) => string
  /** The field and + take no input: while a change runs. */
  disabled?: boolean
  /** The field gets `${testID}-input`, + `${testID}-add`, the close match `${testID}-match`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A category name field with + beside it (37's "Another category", 57's "Add your own"). + turns primary once there is
 * a name. A category with nearly the same name is offered as you type; the same name in other capitals is never made
 * twice.
 */
export function CategoryNameField({
  value,
  onChangeText,
  names,
  onCreate,
  onUse,
  label,
  placeholder = 'Category name',
  leadingIcon = Tag,
  hint,
  disabled = false,
  testID = 'category-name',
  style,
}: CategoryNameFieldProps) {
  const name = value.trim()
  const canAdd = name.length > 0 && !disabled
  const match = closeCategoryMatch(value, names)

  function add() {
    if (!canAdd) return
    if (match?.exact) onUse(match.name)
    else onCreate(name)
  }

  return (
    <View style={[styles.container, style]}>
      <View style={styles.row}>
        <TextField
          testID={`${testID}-input`}
          label={label}
          accessibilityLabel={label ?? placeholder}
          placeholder={placeholder}
          leadingIcon={leadingIcon}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={add}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          returnKeyType='done'
          submitBehavior={canAdd ? 'blurAndSubmit' : 'submit'}
          disabled={disabled}
          hint={name && !match && hint ? hint(name) : undefined}
          style={styles.field}
        />
        <Pressable
          testID={`${testID}-add`}
          accessibilityRole='button'
          accessibilityLabel='Add category'
          accessibilityState={{ disabled: !canAdd }}
          disabled={!canAdd}
          onPress={add}
          style={({ pressed }) => styles.add(name.length > 0, pressed, label != null)}
        >
          <Icon
            icon={Plus}
            size={CATEGORY_NAME_ADD_ICON_SIZE}
            color={name.length > 0 ? 'actionPrimaryFg' : 'actionSecondaryFg'}
          />
        </Pressable>
      </View>
      {match ? (
        <CloseMatchNote
          testID={`${testID}-match`}
          name={match.name}
          onUse={() => onUse(match.name)}
        />
      ) : null}
    </View>
  )
}
