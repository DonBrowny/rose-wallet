import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { expenseCount } from '@/ui/molecules/category-manage-row/category-manage-row'
import { builtInLook } from '@/utils/category/built-in-look'
import { categoryKind } from '@/utils/category/category-kind'
import type { CategoryLook } from '@/utils/category/category-look'
import { recentCategories, searchCategories } from '@/utils/category/category-search'
import { CATEGORY_NAME_MAX_LENGTH, sameCategoryName } from '@/utils/category/close-category-match'
import { Check, CircleX, Plus, Search } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_SEARCH_ICON_SIZE, styles } from './category-search.styles'

/** How many categories show before anything is typed, and how many close matches after. */
export const CATEGORY_SEARCH_ROWS = 5

/** Room a screen keeps under the field above the keyboard: "Create", the heading and the first close match. */
export const SEARCH_KEYBOARD_ROOM = 140

export interface CategorySearchCategory {
  id: number
  name: string
  look: CategoryLook
  /** Counted expenses, for "Your category · 12 expenses". Left out, the line names only the kind. */
  expenseCount?: number
  /** When an expense was last filed under it, in ms, for the recent ones. */
  lastUsed?: number | null
}

export interface CategorySearchProps {
  query: string
  onChangeQuery: (query: string) => void
  categories: CategorySearchCategory[]
  /** Marked with a check, and always among the recent ones. */
  selectedId: number | null
  onChoose: (id: number) => void
  /** "Create “…”": makes the category, as ✓ does after "+ New". Left out, nothing is offered to create. */
  onCreate?: (name: string) => void
  /** Before anything is typed, the recent ones show. Defaults to true; false shows nothing until a letter is typed. */
  showRecent?: boolean
  /** How many categories to list. Defaults to CATEGORY_SEARCH_ROWS. */
  rows?: number
  autoFocus?: boolean
  /** For stories: draws the focused edge without focus. */
  testOnly_focused?: boolean
  /**
   * The input gets `${testID}-input` and Clear `-clear`; "Create" `-create` (its tile `-create-tile`), each category
   * `-option-${id}` (its check `-check`), the
   * headings `-recent` and `-matches`, the line when nothing matches `-empty`.
   */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

function kindLine(category: CategorySearchCategory): string {
  const kind = categoryKind(category.name) === 'yours' ? 'Your category' : 'Built in'
  return category.expenseCount === undefined ? kind : `${kind} · ${expenseCount(category.expenseCount)}`
}

/**
 * The category picker past 12 categories (71): type to find one or to make one. Before typing, the recent ones; while
 * typing, "Create “Pet care”" first, unless a category has that name in any capitals, then the close matches with
 * their number of expenses.
 */
export function CategorySearch({
  query,
  onChangeQuery,
  categories,
  selectedId,
  onChoose,
  onCreate,
  showRecent = true,
  rows = CATEGORY_SEARCH_ROWS,
  autoFocus = false,
  testOnly_focused,
  testID = 'category-search',
  style,
}: CategorySearchProps) {
  const typed = query.trim().length > 0
  const result = searchCategories(query, categories, rows)
  const create = onCreate ? result.create : null
  const shown = typed ? result.matches : showRecent ? recentCategories(categories, selectedId, rows) : []

  function submit() {
    const same = result.matches.find(({ name }) => sameCategoryName(name, query))
    if (same) onChoose(same.id)
    else if (create && onCreate) onCreate(create)
  }

  return (
    <View style={style}>
      <TextField
        testID={`${testID}-input`}
        accessibilityLabel='Search or add a category'
        placeholder='Search or add a category'
        leadingIcon={Search}
        value={query}
        onChangeText={onChangeQuery}
        onSubmitEditing={submit}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        autoCapitalize='sentences'
        autoCorrect={false}
        returnKeyType='done'
        autoFocus={autoFocus}
        testOnly_focused={testOnly_focused}
        trailing={
          query ? (
            <IconButton
              testID={`${testID}-clear`}
              icon={CircleX}
              accessibilityLabel='Clear'
              color='iconSubtle'
              iconSize={CATEGORY_SEARCH_ICON_SIZE}
              onPress={() => onChangeQuery('')}
              style={styles.clear}
            />
          ) : null
        }
      />
      {typed || shown.length > 0 ? (
        <Surface style={styles.results}>
          {create ? (
            <Pressable
              testID={`${testID}-create`}
              accessibilityRole='button'
              accessibilityLabel={`Create category ${create}`}
              onPress={() => onCreate?.(create)}
              style={({ pressed }) => styles.row(pressed, false)}
            >
              <View
                testID={`${testID}-create-tile`}
                style={styles.newTile}
              >
                <Icon
                  icon={Plus}
                  color='brandLink'
                  size={CATEGORY_SEARCH_ICON_SIZE}
                />
              </View>
              <View style={styles.text}>
                <Text
                  weight='semibold'
                  numberOfLines={1}
                  style={styles.createLabel}
                >
                  Create “{create}”
                </Text>
                <Text
                  variant='meta'
                  tone='subtle'
                  numberOfLines={1}
                  style={styles.subtitle}
                >
                  New category · gets {builtInLook(create) ? 'its icon' : 'a letter'} and a free colour
                </Text>
              </View>
            </Pressable>
          ) : null}
          {shown.length > 0 ? (
            <Text
              testID={`${testID}-${typed ? 'matches' : 'recent'}`}
              variant='label'
              tone='subtle'
              accessibilityRole='header'
              style={styles.heading(!!create)}
            >
              {typed ? 'Close matches' : 'Recent'}
            </Text>
          ) : null}
          <View accessibilityRole='radiogroup'>
            {shown.map((category, index) => (
              <Option
                key={category.id}
                testID={`${testID}-option-${category.id}`}
                category={category}
                selected={category.id === selectedId}
                divider={index > 0}
                onPress={() => onChoose(category.id)}
              />
            ))}
          </View>
          {typed && !create && shown.length === 0 ? (
            <Text
              testID={`${testID}-empty`}
              variant='caption'
              tone='muted'
              accessibilityLiveRegion='polite'
              style={styles.empty}
            >
              No category matches “{query.trim()}”.
            </Text>
          ) : null}
        </Surface>
      ) : null}
    </View>
  )
}

interface OptionProps {
  category: CategorySearchCategory
  selected: boolean
  divider: boolean
  onPress: () => void
  testID: string
}

function Option({ category, selected, divider, onPress, testID }: OptionProps) {
  const line = kindLine(category)

  return (
    <Pressable
      testID={testID}
      accessibilityRole='radio'
      accessibilityLabel={`${category.name}, ${line}`}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => styles.row(pressed, divider)}
    >
      <CategoryTile look={category.look} />
      <View style={styles.text}>
        <Text
          weight='medium'
          numberOfLines={1}
        >
          {category.name}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          numberOfLines={1}
          style={styles.subtitle}
        >
          {line}
        </Text>
      </View>
      {selected ? (
        <Icon
          testID={`${testID}-check`}
          icon={Check}
          color='brandLink'
          size={CATEGORY_SEARCH_ICON_SIZE}
        />
      ) : null}
    </Pressable>
  )
}
