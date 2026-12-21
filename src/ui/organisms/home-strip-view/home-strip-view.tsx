import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { CategoryOption } from '@/ui/molecules/category-option/category-option'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { rowsOf } from '@/utils/array/rows-of'
import { Check, CircleAlert, LayoutGrid, RotateCw } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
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
 * others dim, until one is cleared. "Add your own" comes with #122.
 */
export function HomeStripView({
  categories,
  selected,
  failed = false,
  saving = false,
  onToggle,
  onBack,
  onCancel,
  onSave,
  onRetry,
}: HomeStripViewProps) {
  const needed = categories ? stripSize(categories) : HOME_STRIP_SIZE
  const chosen = categories?.filter((category) => selected.includes(category.id)).length ?? 0
  const full = chosen >= needed

  function body(list: PickerCategory[]) {
    return (
      <ScrollView
        testID='home-strip-list'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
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
      </ScrollView>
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
