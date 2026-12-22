import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { ChipInput } from '@/ui/atoms/chip-input/chip-input'
import { Text } from '@/ui/atoms/text/text'
import { CloseMatchNote } from '@/ui/molecules/close-match-note/close-match-note'
import type { CategoryLook } from '@/utils/category/category-look'
import { CATEGORY_NAME_MAX_LENGTH, closeCategoryMatch } from '@/utils/category/close-category-match'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './new-category-field.styles'

export interface NewCategoryFieldProps {
  value: string
  onChangeText: (text: string) => void
  /** The names of the categories there are, for the close match. */
  names: readonly string[]
  /** ✓ with a name no category has, ignoring capitals: make it. The name is trimmed and never empty. */
  onCreate: (name: string) => void
  /** "Use Groceries", or ✓ with a name a category has in other capitals: choose that one, by its stored name. */
  onUse: (name: string) => void
  /**
   * How the new category would look, for the line under the field (70). Left out, there is no line (67). Shown only
   * while the name is new.
   */
  preview?: CategoryLook
  /** Defaults to true: the field opens from "+ New", ready to type. */
  autoFocus?: boolean
  /** The field gets it (its input `-input`, ✓ `-confirm`); the close match `-match`, the preview `-preview`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Naming a new category in a picker (67, 70): the name only, at most 20 characters, with a counter and ✓. A category
 * with nearly the same name is offered first ("Groceries already exists · Use Groceries"); the same name in other
 * capitals is never made twice.
 */
export function NewCategoryField({
  value,
  onChangeText,
  names,
  onCreate,
  onUse,
  preview,
  autoFocus = true,
  testID = 'new-category',
  style,
}: NewCategoryFieldProps) {
  const match = closeCategoryMatch(value, names)

  function confirm(name: string) {
    if (match?.exact) onUse(match.name)
    else onCreate(name)
  }

  return (
    <View style={[styles.container, style]}>
      <ChipInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        onConfirm={confirm}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        autoFocus={autoFocus}
      />
      {match ? (
        <CloseMatchNote
          testID={`${testID}-match`}
          name={match.name}
          onUse={() => onUse(match.name)}
        />
      ) : preview ? (
        <View
          testID={`${testID}-preview`}
          style={styles.preview}
        >
          <CategoryTile
            look={preview}
            size={26}
          />
          <Text
            variant='meta'
            tone='muted'
            paragraph
            style={styles.previewText}
          >
            New categories get a letter and a free colour. Pick an icon later in Settings.
          </Text>
        </View>
      ) : null}
    </View>
  )
}
